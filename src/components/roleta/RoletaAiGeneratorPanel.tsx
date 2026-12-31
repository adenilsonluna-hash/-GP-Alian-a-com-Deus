import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { BIBLE_BOOKS } from '../../data/bibleBooks';
import { ROLETA_MODALITIES } from '../../data/roletaSeed';
import {
  Reading365FilterConfig,
  ResolvedReading365Scope,
  RoletaBibleVersion,
  RoletaCategory,
  RoletaDifficulty,
  RoletaMainMode,
  RoletaModalityId,
  RoletaQuestion,
  RoletaValidationReport,
} from '../../types/roleta';
import { createDeterministicId } from '../../utils/roletaEngine';
import {
  findBibleBook,
  getReadingPlanDaysForChapter,
  resolveReading365Scope,
} from '../../utils/roletaReading365';
import { prepareShuffledAlternatives } from '../../utils/roletaShuffle';
import { formatBibleRefLabel, validateRoletaQuestion } from '../../utils/roletaValidation';
import { getAdminAuthHeaders } from '../../utils/adminAuth';
import { getUserAuthHeaders } from '../../utils/userAccessClient';

interface RoletaAiGeneratorPanelProps {
  categories: RoletaCategory[];
  existingQuestions: RoletaQuestion[];
  defaultBibleVersion: RoletaBibleVersion;
  readingConfig: Reading365FilterConfig;
  readingStartDate: string;
  prefillScope?: { scopeLabel: string; allowedChapters: string[] } | null;
  onPublishQuestions: (approved: RoletaQuestion[]) => void;
  onNotify: (message: string) => void;
}

interface RawAiQuestion {
  prompt: string;
  answer: string;
  alternatives?: string[];
  hints?: string[];
  bookName: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
  explanation: string;
  practicalApplication?: string;
  categoryId?: string;
  modalityId?: string;
  difficulty?: string;
}

const QUICK_PRESETS = [
  {
    label: 'Gênesis — Leitura Jan/2027',
    prompt:
      'Crie 8 perguntas edificantes sobre os capítulos de Gênesis lidos em janeiro no plano 365 (criação, Noé, Abraão, Isaque, Jacó e José), com foco em lições para casais e família.',
    count: 8,
    mainMode: 'leitura365' as RoletaMainMode,
    difficulty: 'mista' as const,
  },
  {
    label: 'Casamento Bíblico (Difícil)',
    prompt:
      'Crie 6 perguntas bíblicas de nível difícil sobre aliança conjugal, amor sacrificial, respeito mútuo e fidelidade no casamento, baseadas em Gênesis, Provérbios, Cantares, Efésios 5 e 1 Pedro 3.',
    count: 6,
    mainMode: 'conhecimento_geral' as RoletaMainMode,
    difficulty: 'dificil' as const,
  },
  {
    label: 'Criação de Filhos e Lar',
    prompt:
      'Crie 6 perguntas bíblicas sobre educação de filhos, disciplina com amor, herança espiritual e sabedoria no lar cristão.',
    count: 6,
    mainMode: 'conhecimento_geral' as RoletaMainMode,
    difficulty: 'intermediaria' as const,
  },
  {
    label: 'Mulheres da Bíblia',
    prompt:
      'Crie 6 perguntas criativas sobre mulheres marcantes das Escrituras (Sara, Rute, Ana, Ester, Débora, Maria e Priscila), destacando fé e coragem.',
    count: 6,
    mainMode: 'conhecimento_geral' as RoletaMainMode,
    difficulty: 'mista' as const,
  },
  {
    label: 'Rodada Mista para Reunião',
    prompt:
      'Crie 8 perguntas variadas para animar a reunião do GP Aliança com Deus, misturando parábolas de Jesus, milagres, personagens do Antigo Testamento e aplicação para casais.',
    count: 8,
    mainMode: 'conhecimento_geral' as RoletaMainMode,
    difficulty: 'mista' as const,
  },
  {
    label: 'Desafio entre Equipes (4 Casais)',
    prompt:
      'Crie 8 perguntas equilibradas para um Desafio entre Equipes em duelos diretos, sendo metade fáceis e metade intermediárias, com alternativas bem elaboradas.',
    count: 8,
    mainMode: 'conhecimento_geral' as RoletaMainMode,
    difficulty: 'mista' as const,
  },
];

export const RoletaAiGeneratorPanel: React.FC<RoletaAiGeneratorPanelProps> = ({
  categories,
  existingQuestions,
  defaultBibleVersion,
  readingConfig,
  readingStartDate,
  prefillScope,
  onPublishQuestions,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState(
    'Crie perguntas bíblicas edificantes sobre casamento, família e fé para nossa reunião presencial de casais.'
  );
  const [count, setCount] = useState(6);
  const [mainMode, setMainMode] = useState<RoletaMainMode>(
    prefillScope ? 'leitura365' : 'conhecimento_geral'
  );
  const [categoryId, setCategoryId] = useState<string>('');
  const [modalityId, setModalityId] = useState<RoletaModalityId>('roleta_tradicional');
  const [difficulty, setDifficulty] = useState<'mista' | RoletaDifficulty>('mista');
  const [bibleVersion, setBibleVersion] = useState<RoletaBibleVersion>(defaultBibleVersion);
  const [lockReadingScope, setLockReadingScope] = useState(Boolean(prefillScope));
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<RoletaQuestion[]>([]);

  const resolvedScope: ResolvedReading365Scope = useMemo(
    () => resolveReading365Scope(readingConfig, readingStartDate),
    [readingConfig, readingStartDate]
  );

  useEffect(() => {
    if (prefillScope) {
      setMainMode('leitura365');
      setLockReadingScope(true);
      setPrompt(
        `Crie perguntas fiéis exclusivamente sobre os capítulos do período "${prefillScope.scopeLabel}" do plano Leitura 365 Dias, aplicando os ensinamentos para casais cristãos.`
      );
    }
  }, [prefillScope]);

  const validCategoryIds = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);

  const draftReports = useMemo(() => {
    const map = new Map<string, RoletaValidationReport>();
    drafts.forEach((draft, idx) => {
      const priorDrafts = drafts.slice(0, idx);
      map.set(
        draft.id,
        validateRoletaQuestion(
          draft,
          [...existingQuestions, ...priorDrafts],
          mainMode === 'leitura365' && lockReadingScope ? resolvedScope : undefined
        )
      );
    });
    return map;
  }, [drafts, existingQuestions, mainMode, lockReadingScope, resolvedScope]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const allowedChapters =
        mainMode === 'leitura365' && lockReadingScope
          ? prefillScope?.allowedChapters.length
            ? prefillScope.allowedChapters
            : resolvedScope.allowedChapters.map((c) => `${c.bookName} ${c.chapter}`)
          : [];

      const response = await fetch('/api/roleta/generate-questions', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'GP-Alianca-Client',
          ...getUserAuthHeaders(),
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          prompt,
          count,
          mainMode,
          categoryId: categoryId || undefined,
          modalityId,
          difficulty,
          bibleVersion,
          readingScopeLabel:
            mainMode === 'leitura365' && lockReadingScope
              ? prefillScope?.scopeLabel || resolvedScope.label
              : undefined,
          allowedChapters,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        questions?: RawAiQuestion[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error || `Falha ao gerar perguntas (HTTP ${response.status}).`
        );
      }

      const rawList = Array.isArray(data.questions) ? data.questions : [];
      if (rawList.length === 0) {
        throw new Error('A IA não retornou nenhuma pergunta estruturada. Tente detalhar o pedido.');
      }

      let recentPositions: number[] = [];
      const converted: RoletaQuestion[] = rawList.map((raw) => {
        const matchedBook = findBibleBook(raw.bookName || '') ?? BIBLE_BOOKS[0];
        const safeChapter = Math.max(1, Math.min(matchedBook.chaptersCount, Number(raw.chapter) || 1));
        const safeVerseStart = raw.verseStart && Number(raw.verseStart) > 0 ? Number(raw.verseStart) : undefined;
        const safeVerseEnd =
          raw.verseEnd && safeVerseStart && Number(raw.verseEnd) >= safeVerseStart
            ? Number(raw.verseEnd)
            : undefined;
        const resolvedCategory =
          raw.categoryId && validCategoryIds.has(raw.categoryId)
            ? raw.categoryId
            : categoryId || categories[0]?.id || 'conhecimento_biblico_geral';
        const resolvedDifficulty: RoletaDifficulty =
          raw.difficulty === 'facil' ||
          raw.difficulty === 'intermediaria' ||
          raw.difficulty === 'dificil'
            ? raw.difficulty
            : 'intermediaria';
        const cleanAnswer = String(raw.answer || '').trim();
        const rawAlts = Array.isArray(raw.alternatives)
          ? raw.alternatives.map((a) => String(a || '').trim()).filter(Boolean)
          : [];
        let balancedAlternatives: string[] | undefined = undefined;
        if (rawAlts.length > 0) {
          const shuf = prepareShuffledAlternatives(
            { answer: cleanAnswer, alternatives: rawAlts },
            recentPositions
          );
          recentPositions = shuf.nextRecentPositions;
          balancedAlternatives = shuf.shuffledAlternatives;
        }

        return {
          id: createDeterministicId('q-ia'),
          prompt: String(raw.prompt || '').trim(),
          answer: cleanAnswer,
          alternatives: balancedAlternatives,
          hints: Array.isArray(raw.hints)
            ? raw.hints.map((h) => String(h || '').trim()).filter(Boolean)
            : undefined,
          bibleRef: {
            bookId: matchedBook.id,
            bookName: matchedBook.name,
            chapter: safeChapter,
            verseStart: safeVerseStart,
            verseEnd: safeVerseEnd,
            label: formatBibleRefLabel({
              bookName: matchedBook.name,
              chapter: safeChapter,
              verseStart: safeVerseStart,
              verseEnd: safeVerseEnd,
            }),
          },
          explanation: String(raw.explanation || '').trim(),
          practicalApplication: raw.practicalApplication
            ? String(raw.practicalApplication).trim()
            : undefined,
          categoryId: resolvedCategory,
          modalityId: (raw.modalityId as RoletaModalityId) || modalityId,
          difficulty: resolvedDifficulty,
          bibleVersion,
          origin: 'ia',
          readingPlanDays: getReadingPlanDaysForChapter(matchedBook.id, safeChapter),
          approvalStatus: 'pending_review',
          createdAt: new Date().toISOString(),
          createdBy: 'Gemini IA (Validado)',
        };
      });

      setDrafts(converted);
      onNotify(`${converted.length} rascunhos gerados. Revise a validação em 7 etapas antes de publicar.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao contatar a IA.');
    } finally {
      setLoading(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<RoletaQuestion>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const publishableDrafts = useMemo(
    () => drafts.filter((d) => draftReports.get(d.id)?.canPublish),
    [drafts, draftReports]
  );

  const handlePublishSingle = (draft: RoletaQuestion) => {
    const report = draftReports.get(draft.id);
    if (!report?.canPublish) {
      onNotify('Corrija os erros obrigatórios antes de publicar esta pergunta.');
      return;
    }
    const balancedAlternatives = draft.alternatives?.length
      ? prepareShuffledAlternatives({
          answer: draft.answer,
          alternatives: draft.alternatives,
        }).shuffledAlternatives
      : draft.alternatives;
    onPublishQuestions([
      { ...draft, alternatives: balancedAlternatives, approvalStatus: 'approved' },
    ]);
    removeDraft(draft.id);
    onNotify('Pergunta validada e publicada no banco oficial!');
  };

  const handlePublishAllValid = () => {
    if (publishableDrafts.length === 0) return;
    let recentPositions: number[] = [];
    const prepared = publishableDrafts.map((d) => {
      if (!d.alternatives?.length) {
        return { ...d, approvalStatus: 'approved' as const };
      }
      const shuf = prepareShuffledAlternatives(
        { answer: d.answer, alternatives: d.alternatives },
        recentPositions
      );
      recentPositions = shuf.nextRecentPositions;
      return {
        ...d,
        alternatives: shuf.shuffledAlternatives,
        approvalStatus: 'approved' as const,
      };
    });
    onPublishQuestions(prepared);
    const publishedIds = new Set(publishableDrafts.map((d) => d.id));
    setDrafts((prev) => prev.filter((d) => !publishedIds.has(d.id)));
    onNotify(`${publishableDrafts.length} pergunta(s) validada(s) e publicada(s) no banco!`);
  };

  return (
    <div className="space-y-6" data-testid="roleta-ai-panel">
      {/* Header */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#1b160d] via-[#12100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
          <Sparkles className="h-4 w-4" />
          <span>Estúdio Criativo com Validação Bíblica Obrigatória</span>
        </div>
        <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
          Criar Perguntas com IA
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-[#c8bda6]">
          Gere perguntas inéditas adaptadas ao grupo, sempre priorizando fidelidade à versão ARA e
          passando pelo validador bíblico de 7 etapas antes de entrar no banco oficial.
        </p>

        {/* 6 Quick Presets */}
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#b9ae98]">
            Sugestões Rápidas
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setPrompt(preset.prompt);
                  setCount(preset.count);
                  setMainMode(preset.mainMode);
                  setDifficulty(preset.difficulty);
                  setLockReadingScope(preset.mainMode === 'leitura365');
                }}
                className="rounded-xl border border-[#3a3020] bg-[#1a150c] px-3 py-1.5 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#241d10]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5"
      >
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
            O que você deseja gerar para a reunião?
          </label>
          <textarea
            data-testid="roleta-ai-prompt"
            required
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex.: Crie 8 perguntas sobre a história de José no Egito com aplicação para o casamento..."
            className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3.5 py-2.5 text-sm text-[#f7f2e7] placeholder-[#7d725e] focus:border-[#d9b24c] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Modo</label>
            <select
              value={mainMode}
              onChange={(e) => {
                const next = e.target.value as RoletaMainMode;
                setMainMode(next);
                if (next === 'leitura365') setLockReadingScope(true);
              }}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            >
              <option value="conhecimento_geral">Conhecimento Geral</option>
              <option value="leitura365">Leitura 365 Dias</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Quantidade</label>
            <input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 6)))}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Dificuldade</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'mista' | RoletaDifficulty)}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            >
              <option value="mista">Mista</option>
              <option value="facil">Fácil</option>
              <option value="intermediaria">Intermediária</option>
              <option value="dificil">Difícil</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
              Versão Bíblica
            </label>
            <select
              value={bibleVersion}
              onChange={(e) => setBibleVersion(e.target.value as RoletaBibleVersion)}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            >
              <option value="ARA">ARA (Padrão)</option>
              <option value="ARC">ARC</option>
              <option value="NVI">NVI</option>
              <option value="NAA">NAA</option>
              <option value="NVT">NVT</option>
              <option value="ACF">ACF</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Modalidade</label>
            <select
              value={modalityId}
              onChange={(e) => setModalityId(e.target.value as RoletaModalityId)}
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            >
              {ROLETA_MODALITIES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#2c2416] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
            >
              <option value="">Categoria automática pela IA</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {mainMode === 'leitura365' && (
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#4a3a14] bg-[#1a150c] px-3 py-2 text-xs text-[#f5dc8e]">
                <input
                  type="checkbox"
                  checked={lockReadingScope}
                  onChange={(e) => setLockReadingScope(e.target.checked)}
                  className="accent-[#d9b24c]"
                />
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  Restringir ao período: <strong>{prefillScope?.scopeLabel || resolvedScope.label}</strong>
                </span>
              </label>
            )}
          </div>

          <button
            type="submit"
            data-testid="roleta-ai-generate-btn"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-2.5 text-sm font-bold text-[#0e0c08] transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Gerando e Validando...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Gerar Rascunhos com IA</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3.5 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>{errorMsg}</div>
          </div>
        )}
      </form>

      {/* Draft Review Area */}
      {drafts.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4a3a14] bg-[#19150d] px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
              <ShieldCheck className="h-4 w-4" />
              <span>
                Rascunhos Gerados ({drafts.length}) · {publishableDrafts.length} aptos para
                publicação
              </span>
            </div>
            <button
              type="button"
              disabled={publishableDrafts.length === 0}
              onClick={handlePublishAllValid}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Aprovar e Publicar Todas Válidas ({publishableDrafts.length})</span>
            </button>
          </div>

          <div className="space-y-3">
            {drafts.map((draft, idx) => {
              const report = draftReports.get(draft.id);
              const canPublish = Boolean(report?.canPublish);
              return (
                <div
                  key={draft.id}
                  className="space-y-3 rounded-2xl border border-[#2c2416] bg-[#14110b] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#d9b24c]">#{idx + 1}</span>
                      <span className="rounded-md border border-[#3a3020] bg-[#1c170e] px-2 py-0.5 font-semibold text-[#f5dc8e]">
                        {draft.bibleRef.label} ({draft.bibleVersion})
                      </span>
                      <span className="uppercase text-[#b9ae98]">{draft.difficulty}</span>
                      {canPublish ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Validação 7/7 OK
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-400">
                          <AlertTriangle className="h-3.5 w-3.5" /> Requer ajuste
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canPublish}
                        onClick={() => handlePublishSingle(draft)}
                        className="rounded-lg bg-[#d9b24c] px-3 py-1.5 text-xs font-bold text-[#0e0c08] disabled:opacity-40"
                      >
                        Publicar no Banco
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraft(draft.id)}
                        className="rounded-lg border border-[#3a3020] p-1.5 text-rose-400 hover:bg-rose-950/30"
                        title="Descartar rascunho"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <input
                        value={draft.prompt}
                        onChange={(e) => updateDraft(draft.id, { prompt: e.target.value })}
                        className="w-full rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-2 text-sm font-semibold text-[#f7f2e7]"
                      />
                    </div>
                    <div>
                      <input
                        value={draft.answer}
                        onChange={(e) => updateDraft(draft.id, { answer: e.target.value })}
                        className="w-full rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-1.5 text-xs text-[#f5dc8e]"
                      />
                    </div>
                    <div>
                      <input
                        value={draft.explanation}
                        onChange={(e) => updateDraft(draft.id, { explanation: e.target.value })}
                        placeholder="Explicação bíblica..."
                        aria-label={`Explicação bíblica do rascunho ${idx + 1}`}
                        className="w-full rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-1.5 text-xs text-[#c8bda6]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        value={draft.practicalApplication ?? ''}
                        onChange={(e) =>
                          updateDraft(draft.id, {
                            practicalApplication: e.target.value || undefined,
                          })
                        }
                        placeholder="Aplicação prática para o casamento e a família (opcional)..."
                        aria-label={`Aplicação prática do rascunho ${idx + 1}`}
                        className="w-full rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-1.5 text-xs text-[#d6c9ae] placeholder-[#7d725e]"
                      />
                    </div>
                    {draft.alternatives && draft.alternatives.length > 0 && (
                      <div className="sm:col-span-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {draft.alternatives.map((alt, altIdx) => (
                          <div
                            key={`${draft.id}-alt-${altIdx}`}
                            className="flex items-center gap-2 rounded-lg border border-[#251f14] bg-[#0c0a07] px-2.5 py-1.5 text-[11px] text-[#d6c9ae]"
                          >
                            <span className="font-mono font-bold text-[#d9b24c]">
                              {String.fromCharCode(65 + altIdx)}
                            </span>
                            <span className="truncate">{alt}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {report && report.issues.length > 0 && (
                    <div className="rounded-xl border border-[#3a3020] bg-[#0e0c08] p-2.5 text-xs">
                      {report.issues.map((iss, i) => (
                        <div
                          key={`${iss.code}-${i}`}
                          className={
                            iss.severity === 'error' ? 'text-rose-400' : 'text-amber-300'
                          }
                        >
                          • {iss.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
