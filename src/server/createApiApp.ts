import express from 'express';
import type { Express, NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { prepareShuffledAlternatives } from '../utils/roletaShuffle.ts';
import { PublishAuthStore } from '../utils/publishAuthServer.ts';
import { AdminAuthStore } from '../utils/adminAuthServer.ts';
import {
  USER_SESSION_COOKIE_NAME,
  UserAccessStore,
} from '../utils/userAccessServer.ts';
import { resolveGlobalDefaultTabs } from '../utils/memberAccessPermissions.ts';
import { resolveSupabasePublicEnv } from '../utils/supabaseClient.ts';

const ALLOWED_TONES = new Set(['acolhedor', 'inspirador', 'descontraido', 'objetivo']);
const ALLOWED_CATEGORIES = new Set(['study', 'fellowship', 'birthday']);
const ALLOWED_ROLETA_VERSIONS = new Set(['ARA', 'ARC', 'NVI', 'NAA', 'NVT', 'ACF']);
const ALLOWED_ROLETA_DIFFS = new Set(['mista', 'facil', 'intermediaria', 'dificil']);
const ALLOWED_ROLETA_MODES = new Set(['leitura365', 'conhecimento_geral']);

const API_BIBLE_BASE = 'https://api.scripture.api.bible/v1';
const BOLLS_BIBLE_BASE = 'https://bolls.life';
const SBB_COPYRIGHT =
  'Texto bíblico: Almeida Revista e Atualizada (ARA), 2ª edição. © 1993 Sociedade Bíblica do Brasil (SBB). Todos os direitos reservados.';

const CANONICAL_USFM_ORDER: string[] = [
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA',
  '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO',
  'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO',
  'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL',
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH',
  'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS',
  '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
];

const USFM_TO_ORDER: Record<string, number> = Object.fromEntries(
  CANONICAL_USFM_ORDER.map((code, idx) => [code, idx + 1])
);

const ORDER_TO_USFM: Record<number, string> = Object.fromEntries(
  CANONICAL_USFM_ORDER.map((code, idx) => [idx + 1, code])
);

interface GenerateWhatsAppPayload {
  groupName: string;
  eventTitle: string;
  eventLabel: string;
  eventCategory: 'study' | 'fellowship' | 'birthday';
  eventDateFormatted: string;
  eventTime: string;
  location: string;
  host: string;
  monthTheme: string;
  description: string;
  verseRef: string;
  verseText: string;
  birthdayNames: string[];
  tone: 'acolhedor' | 'inspirador' | 'descontraido' | 'objetivo';
  extraInstruction: string;
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateGeneratePayload(
  body: unknown
): { ok: true; data: GenerateWhatsAppPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Corpo da requisição inválido.' };
  }
  const raw = body as Record<string, unknown>;

  const eventTitle = sanitizeString(raw.eventTitle, 160);
  const eventDateFormatted = sanitizeString(raw.eventDateFormatted, 80);
  const eventCategory = sanitizeString(raw.eventCategory, 32);
  const tone = sanitizeString(raw.tone, 32) || 'acolhedor';

  if (!eventTitle) {
    return { ok: false, error: 'O tema ou título do encontro é obrigatório.' };
  }
  if (!eventDateFormatted) {
    return { ok: false, error: 'A data do encontro é obrigatória.' };
  }
  if (!ALLOWED_CATEGORIES.has(eventCategory)) {
    return { ok: false, error: 'Categoria de encontro inválida.' };
  }
  if (!ALLOWED_TONES.has(tone)) {
    return { ok: false, error: 'Tom de comunicação inválido.' };
  }

  const birthdayNames = Array.isArray(raw.birthdayNames)
    ? raw.birthdayNames
        .filter((item): item is string => typeof item === 'string')
        .map((s) => s.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 20)
    : [];

  return {
    ok: true,
    data: {
      groupName: sanitizeString(raw.groupName, 100) || 'GP Aliança com Deus',
      eventTitle,
      eventLabel: sanitizeString(raw.eventLabel, 80) || 'Encontro do GP',
      eventCategory: eventCategory as GenerateWhatsAppPayload['eventCategory'],
      eventDateFormatted,
      eventTime: sanitizeString(raw.eventTime, 20) || '20:00',
      location: sanitizeString(raw.location, 140),
      host: sanitizeString(raw.host, 120),
      monthTheme: sanitizeString(raw.monthTheme, 100),
      description: sanitizeString(raw.description, 400),
      verseRef: sanitizeString(raw.verseRef, 80),
      verseText: sanitizeString(raw.verseText, 320),
      birthdayNames,
      tone: tone as GenerateWhatsAppPayload['tone'],
      extraInstruction: sanitizeString(raw.extraInstruction, 260),
    },
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function extractErrorStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const e = err as { status?: number; code?: number; statusCode?: number };
  const status = e.status ?? e.code ?? e.statusCode;
  if (typeof status === 'number' && status >= 400 && status <= 599) return status;
  return 500;
}

function buildUserPrompt(data: GenerateWhatsAppPayload): string {
  const categoryName =
    data.eventCategory === 'study'
      ? 'Estudo Quinzenal de Casais'
      : data.eventCategory === 'birthday'
        ? 'Confraternização e Festa de Aniversariantes'
        : 'Confraternização Mensal de Casais';

  const toneGuide: Record<GenerateWhatsAppPayload['tone'], string> = {
    acolhedor: 'caloroso, familiar, próximo e convidativo para casais cristãos',
    inspirador: 'edificante, poético, com foco espiritual e propósito para o casamento',
    descontraido: 'leve, alegre, comunitário e espontâneo, incentivando a comunhão',
    objetivo: 'direto, organizado e claro, ideal para leitura rápida no WhatsApp',
  };

  const lines = [
    `Grupo: ${data.groupName}`,
    `Tipo de encontro: ${categoryName} (${data.eventLabel})`,
    `Tema do encontro: ${data.eventTitle}`,
    data.monthTheme ? `Tema do mês: ${data.monthTheme}` : '',
    `Data: ${data.eventDateFormatted}`,
    `Horário: ${data.eventTime}`,
    data.location ? `Local: ${data.location}` : 'Local: A confirmar no grupo',
    data.host ? `Anfitriões / Responsáveis: ${data.host}` : '',
    data.description ? `Detalhes: ${data.description}` : '',
    data.verseRef || data.verseText
      ? `Versículo base: ${data.verseRef} ${data.verseText ? `— "${data.verseText}"` : ''}`
      : 'Sugira um versículo bíblico curto e pertinente ao tema.',
    data.birthdayNames.length > 0
      ? `Aniversariantes celebrados: ${data.birthdayNames.join(', ')}`
      : '',
    `Tom desejado: ${toneGuide[data.tone]}`,
    data.extraInstruction ? `Observação adicional da liderança: ${data.extraInstruction}` : '',
  ].filter(Boolean);

  return [
    'Gere o kit completo de divulgação para WhatsApp (mensagem principal, lembrete curto do dia, pergunta quebra-gelo e textos enxutos para o card visual) em português do Brasil.',
    'Regras de qualidade:',
    '- cardKicker: curto (2 a 5 palavras, ex: "Estudo Quinzenal · Março").',
    '- cardHeadline: título forte e elegante para o card visual (máximo 52 caracteres, sem emojis).',
    '- cardSubtitle: frase acolhedora de apoio para o card (máximo 105 caracteres, sem emojis).',
    '- cardVerseRef e cardVerseText: referência bíblica e trecho fiel e conciso (máximo 130 caracteres).',
    '- whatsappMessage: convite bem formatado com *negrito* e _itálico_ do WhatsApp, parágrafos curtos, emojis moderados e elegantes, dados exatos de data/horário/local e chamada clara para confirmação de presença.',
    '- reminderShort: lembrete breve de 3 linhas para enviar no dia do encontro.',
    '- discussionQuestion: 1 pergunta instigante e carinhosa para engajar os casais no grupo antes do encontro.',
    '',
    'Dados do encontro:',
    ...lines,
  ].join('\n');
}

async function generateWithRetry(ai: GoogleGenAI, prompt: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Você é um especialista em comunicação pastoral e design editorial para grupos pequenos de casais cristãos no Brasil. Escreva sempre em português natural, elegante, caloroso e fiel às informações recebidas, sem inventar datas, horários ou endereços diferentes dos informados.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cardKicker: {
                type: Type.STRING,
                description: 'Rótulo editorial curto para o topo do card visual.',
              },
              cardHeadline: {
                type: Type.STRING,
                description: 'Título principal elegante para o card visual (até 52 caracteres).',
              },
              cardSubtitle: {
                type: Type.STRING,
                description: 'Subtítulo acolhedor para o card visual (até 105 caracteres).',
              },
              cardVerseRef: {
                type: Type.STRING,
                description: 'Referência bíblica do encontro.',
              },
              cardVerseText: {
                type: Type.STRING,
                description: 'Texto curto do versículo bíblico (até 130 caracteres).',
              },
              whatsappMessage: {
                type: Type.STRING,
                description: 'Convite completo formatado para WhatsApp com *negrito* e _itálico_.',
              },
              reminderShort: {
                type: Type.STRING,
                description: 'Lembrete curto para enviar no dia do encontro pelo WhatsApp.',
              },
              discussionQuestion: {
                type: Type.STRING,
                description: 'Pergunta de aquecimento ou reflexão para o grupo de casais.',
              },
            },
            required: [
              'cardKicker',
              'cardHeadline',
              'cardSubtitle',
              'cardVerseRef',
              'cardVerseText',
              'whatsappMessage',
              'reminderShort',
              'discussionQuestion',
            ],
          },
        },
      });
      return response;
    } catch (err) {
      lastError = err;
      const status = extractErrorStatus(err);
      if (status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < 2) {
        await sleep(500 * Math.pow(2, attempt));
      }
    }
  }
  throw lastError;
}

function cleanRemoteVerseText(raw: string): string {
  let text = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/èmega/gi, 'Ômega')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.startsWith("'") && text.endsWith("'") && text.length > 2) {
    const inner = text.slice(1, -1).trim();
    if (!inner.includes("'")) {
      text = inner;
    }
  }
  text = text.replace(/:\s*'([^']+)'/g, ': $1');
  return text.trim();
}

function parseApiBibleChapterText(rawContent: string): Array<{ verse: number; text: string }> {
  const cleaned = rawContent
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();

  const verses: Array<{ verse: number; text: string }> = [];
  const regex = /\[(\d{1,3})\]\s*([^\[]+)/g;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(cleaned)) !== null) {
    const verseNum = Number(match[1]);
    const verseText = cleanRemoteVerseText(match[2]);
    if (Number.isInteger(verseNum) && verseNum > 0 && verseText) {
      verses.push({ verse: verseNum, text: verseText });
    }
  }
  return verses;
}

async function fetchBollsAraChapter(
  bookOrder: number,
  chapterNum: number
): Promise<Array<{ verse: number; text: string }> | null> {
  const url = `${BOLLS_BIBLE_BASE}/get-chapter/ARA/${bookOrder}/${chapterNum}/`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'gp-alianca-bible-reader/1.0' },
  });
  if (!resp.ok) return null;

  const data = (await resp.json()) as Array<{ verse?: number; text?: string }>;
  if (!Array.isArray(data) || data.length === 0) return null;

  const verses: Array<{ verse: number; text: string }> = [];
  for (const item of data) {
    const vNum = Number(item.verse);
    const vText = typeof item.text === 'string' ? cleanRemoteVerseText(item.text) : '';
    if (Number.isInteger(vNum) && vNum > 0 && vText) {
      verses.push({ verse: vNum, text: vText });
    }
  }
  verses.sort((a, b) => a.verse - b.verse);
  return verses.length > 0 ? verses : null;
}

function createIpRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'local';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      if (buckets.size > 2000) {
        for (const [k, v] of buckets.entries()) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Muitas solicitações em pouco tempo. Aguarde ${retryAfterSec}s e tente novamente.`,
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

export function createApiApp(options?: { dataDir?: string }): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });
  app.use(express.json({ limit: '128kb' }));

  const defaultDataDir = process.env.VERCEL
    ? '/tmp/.gp-alianca-data'
    : path.resolve(process.cwd(), '.data');
  const resolvedDataDir = options?.dataDir ?? defaultDataDir;
  const publishAuthStore = new PublishAuthStore(resolvedDataDir);
  const adminAuthStore = new AdminAuthStore(resolvedDataDir);
  const userAccessStore = new UserAccessStore({ baseDir: resolvedDataDir });

  const extractBearerToken = (req: Request): string | null => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string') return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
  };

  const extractCookie = (req: Request, name: string): string | null => {
    const header = req.headers.cookie;
    if (typeof header !== 'string' || !header) return null;
    const parts = header.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === name) {
        try {
          return decodeURIComponent(part.slice(idx + 1).trim());
        } catch {
          return null;
        }
      }
    }
    return null;
  };

  const setUserSessionCookie = (res: Response, token: string): void => {
    const maxAgeSec = 30 * 24 * 60 * 60;
    res.setHeader(
      'Set-Cookie',
      `${USER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  };

  const clearUserSessionCookie = (res: Response): void => {
    res.setHeader(
      'Set-Cookie',
      `${USER_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  };

  const hasTrustedCsrfSignal = (req: Request): boolean => {
    if (req.headers['x-requested-with'] === 'GP-Alianca-Client') {
      return true;
    }
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const host =
      (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host'].split(',')[0]?.trim()) ||
      (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
    if (!origin || !host) return false;
    try {
      const parsedOrigin = new URL(origin);
      return parsedOrigin.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  };

  const requireAdminAuth = (req: Request, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!adminAuthStore.verifySessionToken(token)) {
      res.status(401).json({
        error: 'Sessão administrativa obrigatória ou expirada. Faça login como administrador.',
      });
      return;
    }
    next();
  };

  const requireAdminOrTabAutonomy = (requiredTab: 'whatsapp' | 'roleta') => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const bearer = extractBearerToken(req);
      if (adminAuthStore.verifySessionToken(bearer)) {
        next();
        return;
      }
      const cookieToken = extractCookie(req, USER_SESSION_COOKIE_NAME);
      if (!bearer && cookieToken && !hasTrustedCsrfSignal(req)) {
        res.status(403).json({ error: 'Origem da solicitação não autorizada.' });
        return;
      }
      const verified = await userAccessStore.resolveVerifiedSessionWithAccess(bearer || cookieToken);
      if (verified.valid && verified.user.allowedTabs?.includes(requiredTab)) {
        next();
        return;
      }
      if (!hasTrustedCsrfSignal(req)) {
        res.status(403).json({ error: 'Origem da solicitação não autorizada.' });
        return;
      }
      const accessConfig = await userAccessStore.loadAuthoritativeAccessConfig();
      const freeDefaultTabs = resolveGlobalDefaultTabs(accessConfig).allowedTabs;
      if (freeDefaultTabs.includes(requiredTab)) {
        next();
        return;
      }
      res.status(401).json({
        error: 'Acesso não autorizado para esta aba. Solicite liberação ao administrador do sistema.',
      });
    };
  };

  const aiWhatsappRateLimit = createIpRateLimiter(20, 5 * 60 * 1000);
  const aiRoletaRateLimit = createIpRateLimiter(15, 5 * 60 * 1000);
  const bibleSearchRateLimit = createIpRateLimiter(60, 60 * 1000);
  const userMemberLoginRateLimit = createIpRateLimiter(25, 10 * 60 * 1000);
  const adminSetupRateLimit = createIpRateLimiter(10, 10 * 60 * 1000);

  let cachedAraBibleMeta: { id: string; name: string; copyright: string } | null = null;
  const serverChapterCache = new Map<
    string,
    { verses: Array<{ verse: number; text: string }>; source: 'api-bible' | 'bolls-ara'; copyright: string }
  >();

  async function resolveLicensedAraBible(
    apiKey: string
  ): Promise<{ id: string; name: string; copyright: string } | null> {
    if (cachedAraBibleMeta) return cachedAraBibleMeta;

    const explicitId = process.env.API_BIBLE_ARA_ID?.trim();
    if (explicitId) {
      const checkResp = await fetch(`${API_BIBLE_BASE}/bibles/${encodeURIComponent(explicitId)}`, {
        headers: { 'api-key': apiKey, Accept: 'application/json' },
      });
      if (!checkResp.ok) return null;
      cachedAraBibleMeta = {
        id: explicitId,
        name: 'Almeida Revista e Atualizada (ARA)',
        copyright: SBB_COPYRIGHT,
      };
      return cachedAraBibleMeta;
    }

    const resp = await fetch(`${API_BIBLE_BASE}/bibles?language=por`, {
      headers: { 'api-key': apiKey, Accept: 'application/json' },
    });
    if (!resp.ok) return null;

    const payload = (await resp.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        nameLocal?: string;
        abbreviation?: string;
        abbreviationLocal?: string;
        copyright?: string;
      }>;
    };

    const candidates = payload.data ?? [];
    const araMatch = candidates.find((item) => {
      const combined = `${item.name ?? ''} ${item.nameLocal ?? ''} ${item.abbreviation ?? ''} ${item.abbreviationLocal ?? ''}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return combined.includes('revista e atualizada') || /\bara\b/.test(combined);
    });

    if (!araMatch?.id) return null;
    cachedAraBibleMeta = {
      id: araMatch.id,
      name: araMatch.nameLocal || araMatch.name || 'Almeida Revista e Atualizada (ARA)',
      copyright: araMatch.copyright || SBB_COPYRIGHT,
    };
    return cachedAraBibleMeta;
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, runtime: process.env.VERCEL ? 'vercel' : 'node' });
  });

  // --- Server-Side Administrator Authentication (scrypt + HMAC Bearer Session) ---
  app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(adminAuthStore.getStatus());
  });

  app.post('/api/admin/auth/setup', adminSetupRateLimit, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const password = typeof body.password === 'string' ? body.password : '';
    const result = adminAuthStore.setupInitialPassword(password);
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.status(201).json({
      ok: true,
      token: result.token,
      expiresAt: result.expiresAt,
      status: result.status,
    });
  });

  app.post('/api/admin/auth/verify', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const password = typeof body.password === 'string' ? body.password : '';
    const clientKey = req.ip || 'local';
    const result = adminAuthStore.verifyPassword(password, clientKey);
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, error: result.error });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      expiresAt: result.expiresAt,
      source: result.source,
    });
  });

  app.post('/api/admin/auth/change', requireAdminAuth, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const clientKey = req.ip || 'local';
    const result = adminAuthStore.changePassword({ currentPassword, newPassword, clientKey });
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ ok: true, status: result.status });
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    adminAuthStore.revokeSessionToken(token);
    res.json({ ok: true });
  });

  // --- First-Access User Identification & SMS/Email OTP Verification ---
  app.get('/api/user-access/me', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const bearer = extractBearerToken(req);
    const cookieToken = extractCookie(req, USER_SESSION_COOKIE_NAME);
    const token = bearer || cookieToken;
    const verified = await userAccessStore.resolveVerifiedSessionWithAccess(token);
    if (!verified.valid) {
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      token: bearer ? undefined : cookieToken ?? undefined,
      user: verified.user,
    });
  });

  app.post(
    '/api/user-access/member-login',
    userMemberLoginRateLimit,
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const clientKey = req.ip || 'local';
      const result = await userAccessStore.loginByMemberPhone(req.body, clientKey);
      if (result.body.ok && result.body.token) {
        setUserSessionCookie(res, result.body.token);
      }
      res.status(result.statusCode).json(result.body);
    }
  );

  app.post('/api/user-access/sync-members', requireAdminAuth, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as { couples?: unknown } | null;
    if (!body || !Array.isArray(body.couples)) {
      res.status(400).json({ error: 'Lista de membros inválida.' });
      return;
    }
    userAccessStore.saveMembersMirror(body.couples);
    res.json({ ok: true });
  });

  app.post('/api/user-access/sync-permissions', requireAdminAuth, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as { config?: unknown } | null;
    if (!body || !body.config || typeof body.config !== 'object') {
      res.status(400).json({ error: 'Configuração de permissões inválida.' });
      return;
    }
    const saved = userAccessStore.saveAccessConfigMirror(body.config);
    res.json({ ok: true, config: saved });
  });

  app.post('/api/user-access/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const bearer = extractBearerToken(req);
    const cookieToken = extractCookie(req, USER_SESSION_COOKIE_NAME);
    if (!bearer && cookieToken && !hasTrustedCsrfSignal(req)) {
      res.status(403).json({ error: 'Origem da solicitação não autorizada.' });
      return;
    }
    userAccessStore.revokeSessionToken(bearer || cookieToken);
    clearUserSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/user-access/users', requireAdminAuth, (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ users: userAccessStore.listUsersForAdmin() });
  });

  // --- Server-Side Calendar Publication Password Protection ---
  app.get('/api/calendar/publish-auth/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(publishAuthStore.getStatus());
  });

  app.post('/api/calendar/publish-auth/setup', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const password = typeof body.password === 'string' ? body.password : '';
    const recoveryPhrase = typeof body.recoveryPhrase === 'string' ? body.recoveryPhrase : '';
    const updatedBy = sanitizeString(body.updatedBy, 80);

    const result = publishAuthStore.setupInitialPassword({
      password,
      recoveryPhrase,
      updatedBy,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, status: result.status });
  });

  app.post('/api/calendar/publish-auth/verify', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const password = typeof body.password === 'string' ? body.password : '';
    const clientKey = req.ip || 'local';
    const result = publishAuthStore.verifyPassword(password, clientKey);
    if (!result.ok) {
      res.status(result.statusCode).json({ ok: false, authorized: false, error: result.error });
      return;
    }
    res.json({
      ok: true,
      authorized: true,
      verifiedAt: result.verifiedAt,
      source: result.source,
    });
  });

  app.post('/api/calendar/publish-auth/change', requireAdminAuth, (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const recoveryPhrase = typeof body.recoveryPhrase === 'string' ? body.recoveryPhrase : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const newRecoveryPhrase =
      typeof body.newRecoveryPhrase === 'string' ? body.newRecoveryPhrase : '';
    const updatedBy = sanitizeString(body.updatedBy, 80);
    const clientKey = req.ip || 'local';

    const result = publishAuthStore.changePassword({
      currentPassword,
      recoveryPhrase,
      newPassword,
      newRecoveryPhrase,
      updatedBy,
      clientKey,
    });
    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }
    res.json({ ok: true, status: result.status });
  });

  // --- WhatsApp Invite Generator (Gemini) ---
  app.post(
    '/api/whatsapp/generate',
    requireAdminOrTabAutonomy('whatsapp'),
    aiWhatsappRateLimit,
    async (req: Request, res: Response) => {
    const validated = validateGeneratePayload(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'A chave do Gemini não está configurada no servidor. Verifique GEMINI_API_KEY nas variáveis de ambiente.',
      });
      return;
    }

    try {
      const prompt = buildUserPrompt(validated.data);
      const response = await generateWithRetry(ai, prompt);
      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'O modelo Gemini retornou uma resposta vazia. Tente gerar novamente.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        cardKicker: sanitizeString(parsed.cardKicker, 60) || validated.data.eventLabel,
        cardHeadline: sanitizeString(parsed.cardHeadline, 80) || validated.data.eventTitle,
        cardSubtitle: sanitizeString(parsed.cardSubtitle, 160),
        cardVerseRef: sanitizeString(parsed.cardVerseRef, 80) || validated.data.verseRef,
        cardVerseText: sanitizeString(parsed.cardVerseText, 180) || validated.data.verseText,
        whatsappMessage: sanitizeString(parsed.whatsappMessage, 2400),
        reminderShort: sanitizeString(parsed.reminderShort, 700),
        discussionQuestion: sanitizeString(parsed.discussionQuestion, 400),
        model: 'gemini-4-hydrogen',
      });
    } catch (err) {
      const status = extractErrorStatus(err);
      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Não foi possível autenticar com a API do Gemini. Confira sua variável GEMINI_API_KEY.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'Limite de solicitações do Gemini atingido temporariamente. Aguarde alguns instantes e tente novamente.',
        });
        return;
      }
      res.status(502).json({
        error: 'Não foi possível gerar o conteúdo com o Gemini no momento. Tente novamente.',
      });
    }
  });

  // --- Roda da Verdade: AI Question Generation (Gemini Interactions API) ---
  app.post(
    '/api/roleta/generate-questions',
    requireAdminOrTabAutonomy('roleta'),
    aiRoletaRateLimit,
    async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Corpo da requisição inválido.' });
      return;
    }

    const promptText = sanitizeString(body.prompt, 700);
    if (promptText.length < 6) {
      res.status(400).json({ error: 'Descreva o tema ou objetivo das perguntas (mínimo de 6 caracteres).' });
      return;
    }

    const rawCount = Number(body.count ?? 6);
    const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(30, Math.round(rawCount))) : 6;
    const mainMode = sanitizeString(body.mainMode, 32) || 'conhecimento_geral';
    if (!ALLOWED_ROLETA_MODES.has(mainMode)) {
      res.status(400).json({ error: 'Modo de jogo inválido.' });
      return;
    }

    const bibleVersion = sanitizeString(body.bibleVersion, 12).toUpperCase() || 'ARA';
    if (!ALLOWED_ROLETA_VERSIONS.has(bibleVersion)) {
      res.status(400).json({ error: 'Versão bíblica inválida.' });
      return;
    }

    const difficulty = sanitizeString(body.difficulty, 24) || 'mista';
    if (!ALLOWED_ROLETA_DIFFS.has(difficulty)) {
      res.status(400).json({ error: 'Nível de dificuldade inválido.' });
      return;
    }

    const categoryId = sanitizeString(body.categoryId, 64);
    const modalityId = sanitizeString(body.modalityId, 64) || 'roleta_tradicional';
    const readingScopeLabel = sanitizeString(body.readingScopeLabel, 140);
    const allowedChapters = Array.isArray(body.allowedChapters)
      ? body.allowedChapters
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 120)
      : [];

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'A chave do Gemini não está configurada no servidor. Verifique GEMINI_API_KEY nas variáveis de ambiente.',
      });
      return;
    }

    const systemInstruction = [
      'Você é um especialista bíblico cristão evangélico, educador pastoral para grupos de casais (GP Aliança com Deus).',
      `Versão bíblica de referência prioritária: ${bibleVersion} (Almeida Revista e Atualizada quando ARA).`,
      'REGRAS INVIOLÁVEIS DE FIDELIDADE BÍBLICA:',
      '1. NUNCA invente capítulos, versículos ou citações literais.',
      '2. Cada pergunta deve citar livro (em português oficial), capítulo real existente e versículo(s) quando aplicável.',
      '3. Evite temas doutrinários polêmicos ou extrabíblicos; priorize clareza, edificação de casais, família e fidelidade ao texto sagrado.',
      '4. Forneça sempre 4 alternativas claras, distintas e plausíveis (ou 2 para Verdadeiro/Falso) onde a resposta correta coincide exatamente com uma das alternativas. Varie a posição da alternativa correta entre A, B, C e D (nunca repita sempre na primeira opção).',
      '5. Forneça de 2 a 3 pistas progressivas (da mais sutil para a mais direta), uma explicação bíblica concisa e uma aplicação prática cristã para o casamento/família (practicalApplication).',
      '6. Use português brasileiro natural, elegante e pronto para leitura em voz alta na reunião presencial.',
    ].join('\n');

    const scopeBlock =
      mainMode === 'leitura365' && allowedChapters.length > 0
        ? `\nRESTRIÇÃO ESTRITA DE LEITURA BÍBLICA 365 DIAS (${readingScopeLabel || 'Período selecionado'}):\nUse EXCLUSIVAMENTE capítulos contidos nesta lista: ${allowedChapters.join(', ')}.\nNão utilize nenhum capítulo fora dessa lista.`
        : '';

    const userInput = [
      `Solicitação do líder: ${promptText}`,
      `Quantidade exata de perguntas: ${count}`,
      `Modo: ${mainMode === 'leitura365' ? 'Leitura Bíblica 365 Dias' : 'Conhecimento Bíblico Geral'}`,
      categoryId ? `Categoria sugerida (id): ${categoryId}` : 'Escolha o id de categoria mais adequado entre: casamento, familia, amor_respeito, marido_esposa, filhos_educacao, pais_filhos, relacionamento, perdao_reconciliacao, fe_vida_crista, conhecimento_biblico, personagens_biblicos, mulheres_biblia, homens_biblia, historias_biblicas, proverbios_sabedoria, mandamentos, promessas_deus, oracao, igreja_comunhao, livros_biblia, vida_cotidiana, perguntas_surpresa, antigo_testamento, novo_testamento, frutos_espirito, principios_valores.',
      `Modalidade principal (id): ${modalityId}`,
      `Dificuldade desejada: ${difficulty === 'mista' ? 'variada entre facil, intermediaria e dificil' : difficulty}`,
      `Versão bíblica: ${bibleVersion}`,
      scopeBlock,
      'Retorne exclusivamente JSON seguindo o schema informado.',
    ].join('\n');

    const responseFormat = {
      type: 'object',
      properties: {
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              answer: { type: 'string' },
              alternatives: { type: 'array', items: { type: 'string' } },
              hints: { type: 'array', items: { type: 'string' } },
              bookName: { type: 'string' },
              chapter: { type: 'integer' },
              verseStart: { type: 'integer' },
              verseEnd: { type: 'integer' },
              explanation: { type: 'string' },
              practicalApplication: { type: 'string' },
              categoryId: { type: 'string' },
              modalityId: { type: 'string' },
              difficulty: { type: 'string', enum: ['facil', 'intermediaria', 'dificil'] },
            },
            required: [
              'prompt',
              'answer',
              'alternatives',
              'hints',
              'bookName',
              'chapter',
              'explanation',
              'practicalApplication',
              'categoryId',
              'modalityId',
              'difficulty',
            ],
          },
        },
      },
      required: ['questions'],
    };

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: userInput,
        response_format: responseFormat,
      });

      const interactionOutputs = (
        (interaction as unknown as { outputs?: Array<{ type?: string; text?: string }> }).outputs ?? []
      );
      const textOutput = interactionOutputs.find(
        (out): out is { type: 'text'; text: string } => out.type === 'text' && typeof out.text === 'string'
      );
      const rawText = (textOutput?.text ?? '').trim();

      if (!rawText) {
        res.status(502).json({
          error: 'O modelo Gemini não retornou perguntas. Tente refinar o pedido e gerar novamente.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as { questions?: unknown[] };
      const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
      if (rawQuestions.length === 0) {
        res.status(502).json({
          error: 'Nenhuma pergunta estruturada foi retornada pelo Gemini. Tente novamente.',
        });
        return;
      }

      const recentCorrectPositions: number[] = [];
      const sanitized = rawQuestions.slice(0, 30).map((item) => {
        const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const rawAlts = Array.isArray(q.alternatives)
          ? q.alternatives
              .filter((a): a is string => typeof a === 'string')
              .map((a) => a.trim().slice(0, 180))
              .filter(Boolean)
              .slice(0, 4)
          : [];
        const answerClean = sanitizeString(q.answer, 220);
        const shuffled =
          rawAlts.length >= 2 && answerClean
            ? prepareShuffledAlternatives(
                { answer: answerClean, alternatives: rawAlts },
                recentCorrectPositions
              )
            : null;
        if (shuffled && shuffled.correctIndex >= 0) {
          recentCorrectPositions.push(shuffled.correctIndex);
        }
        const hints = Array.isArray(q.hints)
          ? q.hints
              .filter((h): h is string => typeof h === 'string')
              .map((h) => h.trim().slice(0, 220))
              .filter(Boolean)
              .slice(0, 3)
          : [];
        const diffRaw = sanitizeString(q.difficulty, 24);
        const diffSafe =
          diffRaw === 'facil' || diffRaw === 'intermediaria' || diffRaw === 'dificil'
            ? diffRaw
            : difficulty === 'mista'
            ? 'intermediaria'
            : difficulty;

        return {
          prompt: sanitizeString(q.prompt, 420),
          answer:
            shuffled && shuffled.correctIndex >= 0
              ? shuffled.shuffledAlternatives[shuffled.correctIndex]
              : answerClean,
          alternatives: shuffled ? shuffled.shuffledAlternatives : rawAlts,
          hints,
          bookName: sanitizeString(q.bookName, 60),
          chapter: Number.isInteger(Number(q.chapter)) ? Number(q.chapter) : 1,
          verseStart: Number.isInteger(Number(q.verseStart)) && Number(q.verseStart) > 0 ? Number(q.verseStart) : undefined,
          verseEnd: Number.isInteger(Number(q.verseEnd)) && Number(q.verseEnd) > 0 ? Number(q.verseEnd) : undefined,
          explanation: sanitizeString(q.explanation, 500),
          practicalApplication: sanitizeString(q.practicalApplication, 320),
          categoryId: categoryId || sanitizeString(q.categoryId, 64) || 'conhecimento_biblico',
          modalityId: sanitizeString(q.modalityId, 64) || modalityId,
          difficulty: diffSafe,
          bibleVersion,
        };
      });

      res.json({
        questions: sanitized,
        model: 'gemini-helium',
        bibleVersion,
      });
    } catch (err) {
      const status = extractErrorStatus(err);
      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Não foi possível autenticar com a API do Gemini. Confira sua variável GEMINI_API_KEY.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'Limite de solicitações do Gemini atingido temporariamente. Aguarde alguns instantes e tente novamente.',
        });
        return;
      }
      res.status(502).json({
        error: 'Erro ao gerar perguntas com a IA no momento. Tente novamente em instantes.',
      });
    }
  });

  // --- Full Integral ARA Bible Proxy ---
  app.get('/api/bible/ara/status', async (_req: Request, res: Response) => {
    const apiKey = process.env.API_BIBLE_KEY?.trim();
    if (apiKey) {
      try {
        const meta = await resolveLicensedAraBible(apiKey);
        if (meta) {
          res.json({
            apiConfigured: true,
            provider: 'api-bible',
            bibleName: meta.name,
            bibleId: meta.id,
            totalBooks: 66,
            totalChapters: 1189,
            copyright: meta.copyright,
          });
          return;
        }
      } catch {
        // Fall through cleanly to integral ARA feed
      }
    }

    res.json({
      apiConfigured: true,
      provider: 'bolls-ara',
      bibleName: 'Almeida Revista e Atualizada (ARA)',
      bibleId: 'ARA',
      totalBooks: 66,
      totalChapters: 1189,
      copyright: SBB_COPYRIGHT,
    });
  });

  app.get('/api/bible/ara/chapter/:usfm/:chapter', async (req: Request, res: Response) => {
    const usfm = sanitizeString(req.params.usfm, 8).toUpperCase();
    const chapterNum = Number(req.params.chapter);
    const bookOrder = USFM_TO_ORDER[usfm];

    if (!bookOrder || !Number.isInteger(chapterNum) || chapterNum < 1 || chapterNum > 150) {
      res.status(400).json({ error: 'Referência de livro ou capítulo inválida.' });
      return;
    }

    const cacheKey = `${usfm}_${chapterNum}`;
    const cached = serverChapterCache.get(cacheKey);
    if (cached) {
      res.json({
        usfm,
        chapter: chapterNum,
        verses: cached.verses,
        source: cached.source,
        copyright: cached.copyright,
      });
      return;
    }

    const apiKey = process.env.API_BIBLE_KEY?.trim();
    if (apiKey) {
      try {
        const meta = await resolveLicensedAraBible(apiKey);
        if (meta) {
          const chapterId = `${usfm}.${chapterNum}`;
          const url = `${API_BIBLE_BASE}/bibles/${encodeURIComponent(meta.id)}/chapters/${encodeURIComponent(chapterId)}?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=true`;
          const resp = await fetch(url, {
            headers: { 'api-key': apiKey, Accept: 'application/json' },
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              data?: { content?: string; copyright?: string };
            };
            const verses = parseApiBibleChapterText(data.data?.content ?? '');
            if (verses.length > 0) {
              const entry = {
                verses,
                source: 'api-bible' as const,
                copyright: data.data?.copyright || meta.copyright,
              };
              serverChapterCache.set(cacheKey, entry);
              res.json({ usfm, chapter: chapterNum, ...entry });
              return;
            }
          }
        }
      } catch {
        // Gracefully fall back to integral ARA service
      }
    }

    try {
      const verses = await fetchBollsAraChapter(bookOrder, chapterNum);
      if (!verses) {
        res.status(404).json({ error: 'Capítulo ARA não encontrado.' });
        return;
      }
      const entry = {
        verses,
        source: 'bolls-ara' as const,
        copyright: SBB_COPYRIGHT,
      };
      if (serverChapterCache.size > 1500) {
        serverChapterCache.clear();
      }
      serverChapterCache.set(cacheKey, entry);
      res.json({ usfm, chapter: chapterNum, ...entry });
    } catch {
      res.status(502).json({ error: 'Não foi possível carregar o capítulo ARA no momento.' });
    }
  });

  app.get('/api/bible/ara/search', bibleSearchRateLimit, async (req: Request, res: Response) => {
    const q = sanitizeString(req.query.q, 120);
    if (q.length < 2) {
      res.status(400).json({ error: 'Informe ao menos 2 caracteres para buscar.' });
      return;
    }

    const filterUsfm = sanitizeString(req.query.book, 8).toUpperCase();
    const filterTestament = sanitizeString(req.query.testament, 8).toUpperCase();
    const filterOrder = filterUsfm && filterUsfm !== 'ALL' ? USFM_TO_ORDER[filterUsfm] : undefined;

    const apiKey = process.env.API_BIBLE_KEY?.trim();
    if (apiKey) {
      try {
        const meta = await resolveLicensedAraBible(apiKey);
        if (meta) {
          const url = `${API_BIBLE_BASE}/bibles/${encodeURIComponent(meta.id)}/search?query=${encodeURIComponent(q)}&limit=50`;
          const resp = await fetch(url, {
            headers: { 'api-key': apiKey, Accept: 'application/json' },
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              data?: {
                total?: number;
                verses?: Array<{
                  id?: string;
                  bookId?: string;
                  chapterId?: string;
                  reference?: string;
                  text?: string;
                }>;
              };
            };
            const cleaned = (data.data?.verses ?? []).map((v) => ({
              usfm: (v.bookId || '').toUpperCase(),
              chapter: Number((v.chapterId || '').split('.')[1] || 1),
              verse: Number((v.id || '').split('.')[2] || 1),
              text: cleanRemoteVerseText(v.text || ''),
            }));
            res.json({
              total: data.data?.total ?? cleaned.length,
              verses: cleaned,
              source: 'api-bible',
              copyright: meta.copyright,
            });
            return;
          }
        }
      } catch {
        // Fall through to Bolls ARA search
      }
    }

    try {
      const params = new URLSearchParams({
        search: q,
        match_case: 'false',
        match_whole: 'false',
        limit: '60',
      });
      if (filterOrder) {
        params.set('book', String(filterOrder));
      } else if (filterTestament === 'AT') {
        params.set('book', 'ot');
      } else if (filterTestament === 'NT') {
        params.set('book', 'nt');
      }

      const url = `${BOLLS_BIBLE_BASE}/v2/find/ARA?${params.toString()}`;
      const resp = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'gp-alianca-bible-reader/1.0' },
      });
      if (!resp.ok) {
        res.status(502).json({ error: 'Erro na pesquisa integral da Bíblia ARA.' });
        return;
      }

      const data = (await resp.json()) as {
        total?: number;
        results?: Array<{
          book?: number;
          chapter?: number;
          verse?: number;
          text?: string;
        }>;
      };

      const verses = (data.results ?? [])
        .map((item) => {
          const usfm = item.book ? ORDER_TO_USFM[item.book] : '';
          const ch = Number(item.chapter);
          const v = Number(item.verse);
          const text = typeof item.text === 'string' ? cleanRemoteVerseText(item.text) : '';
          if (!usfm || !Number.isInteger(ch) || !Number.isInteger(v) || !text) return null;
          return { usfm, chapter: ch, verse: v, text };
        })
        .filter((x): x is { usfm: string; chapter: number; verse: number; text: string } => x !== null);

      res.json({
        total: data.total ?? verses.length,
        verses,
        source: 'bolls-ara',
        copyright: SBB_COPYRIGHT,
      });
    } catch {
      res.status(502).json({ error: 'Não foi possível realizar a pesquisa integral na Bíblia ARA.' });
    }
  });

  /**
   * Exposes ONLY validated public Supabase client config (URL + publishable/anon key)
   * when configured via server/Vercel environment variables (SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY).
   * SUPABASE_SECRET_KEY is strictly server-side and is explicitly rejected by validateSupabaseConfig.
   */
  app.get('/api/config/supabase', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const validated = resolveSupabasePublicEnv(process.env);
    if (!validated.valid) {
      res.json({ configured: false });
      return;
    }

    res.json({
      configured: true,
      url: validated.url,
      anonKey: validated.anonKey,
      workspaceId: validated.workspaceId,
    });
  });

  return app;
}
