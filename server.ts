import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_TONES = new Set(['acolhedor', 'inspirador', 'descontraido', 'objetivo']);
const ALLOWED_CATEGORIES = new Set(['study', 'fellowship', 'birthday']);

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/whatsapp/generate', async (req: Request, res: Response) => {
    const validated = validateGeneratePayload(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'A chave do Gemini não está configurada no servidor. Verifique GEMINI_API_KEY em Settings > Secrets.',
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
            'Não foi possível autenticar com a API do Gemini. Confira sua chave em Settings > Secrets.',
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

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
