import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { BIBLE_BOOKS } from '../../data/bibleBooks';
import { ROLETA_MODALITIES } from '../../data/roletaSeed';
import {
  RoletaApprovalStatus,
  RoletaBibleVersion,
  RoletaCategory,
  RoletaDifficulty,
  RoletaModalityId,
  RoletaQuestion,
  RoletaQuestionOrigin,
} from '../../types/roleta';
import { createDeterministicId } from '../../utils/roletaEngine';
import { getReadingPlanDaysForChapter } from '../../utils/roletaReading365';
import {
  exportQuestionBankJson,
  parseImportedQuestionBankJson,
} from '../../utils/roletaStorage';
import {
  formatBibleRefLabel,
  parseBibleRefFromText,
  validateRoletaQuestion,
} from '../../utils/roletaValidation';

interface RoletaQuestionBankPanelProps {
  questions: RoletaQuestion[];
  categories: RoletaCategory[];
  isAdmin: boolean;
  defaultBibleVersion: RoletaBibleVersion;
  onSaveQuestions: (next: RoletaQuestion[]) => void;
  onResetRepetitionHistory: () => void;
  onNotify: (message: string) => void;
}

interface Raw1001Item {
  number: number;
  sectionId?: string;
  question: string;
  answer: string;
  bibleReferences?: string[];
  themes?: string[];
}

function mapThemeToCategory(item: Raw1001Item): string {
  const text = `${item.question} ${item.answer} ${(item.themes || []).join(' ')}`.toLowerCase();
  if (/casamento|esposa|marido|cônjuge|bodas/.test(text)) return 'casamento';
  if (/família|lar|pais|filhos|mãe|pai/.test(text)) return 'familia';
  if (/oração|orar|jejum|clamar|súplica/.test(text)) return 'oracao';
  if (/igreja|missão|evangelho|evangeliz|apóstolo/.test(text)) return 'igreja_comunhao';
  if (/milagre|curou|ressuscit|parábola|arca|dilúvio|mar vermelho/.test(text)) return 'historias_biblicas';
  if (/mulher|maria|rute|ester|sara|raquel|débora|ana/.test(text)) return 'mulheres_biblia';
  if (/perdão|perdoar|reconcil|misericórdia/.test(text)) return 'perdao_reconciliacao';
  if (/provérbio|sabedoria|salomão|sábio/.test(text)) return 'proverbios_sabedoria';
  if (/promessa|aliança|pacto|eterno/.test(text)) return 'promessas_deus';
  if (/mandamento|lei|decálogo|obedecer/.test(text)) return 'mandamentos';
  if (/salvação|graça|santidad|fé|espírito santo|jesus|cristo/.test(text)) return 'fe_vida_crista';
  if (/quem era|quem foi|rei|profeta|juiz|patriarca/.test(text)) return 'personagens_biblicos';
  return 'conhecimento_biblico';
}

export const RoletaQuestionBankPanel: React.FC<RoletaQuestionBankPanelProps> = ({
  questions,
  categories,
  isAdmin,
  defaultBibleVersion,
  onSaveQuestions,
  onResetRepetitionHistory,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | RoletaDifficulty>('all');
  const [originFilter, setOriginFilter] = useState<'all' | RoletaQuestionOrigin>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RoletaApprovalStatus | 'archived'>('all');
  const [bookFilter, setBookFilter] = useState('all');
  const [chapterFilter, setChapterFilter] = useState('');
  const [importing1001, setImporting1001] = useState(false);
  const [importBatchSize, setImportBatchSize] = useState(50);
  const [editing, setEditing] = useState<RoletaQuestion | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    const chapNum = Number(chapterFilter) || 0;
    return questions.filter((item) => {
      if (statusFilter === 'archived') {
        if (!item.archived) return false;
      } else {
        if (item.archived) return false;
        if (statusFilter !== 'all' && item.approvalStatus !== statusFilter) return false;
      }
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && item.difficulty !== difficultyFilter) return false;
      if (originFilter !== 'all' && item.origin !== originFilter) return false;
      if (bookFilter !== 'all' && item.bibleRef.bookId !== bookFilter) return false;
      if (chapNum > 0 && item.bibleRef.chapter !== chapNum) return false;
      if (qLower) {
        const hay = `${item.prompt} ${item.answer} ${item.bibleRef.label} ${item.explanation}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [
    questions,
    search,
    categoryFilter,
    difficultyFilter,
    originFilter,
    statusFilter,
    bookFilter,
    chapterFilter,
  ]);

  const activeValidation = useMemo(() => {
    if (!editing) return null;
    return validateRoletaQuestion(
      editing,
      questions.filter((q) => q.id !== editing.id)
    );
  }, [editing, questions]);

  const openCreateModal = () => {
    const book = BIBLE_BOOKS[0];
    setEditing({
      id: createDeterministicId('q'),
      prompt: '',
      answer: '',
      alternatives: ['', '', '', ''],
      hints: ['', ''],
      bibleRef: {
        bookId: book.id,
        bookName: book.name,
        chapter: 1,
        verseStart: 1,
        label: formatBibleRefLabel({ bookName: book.name, chapter: 1, verseStart: 1 }),
      },
      explanation: '',
      categoryId: categories[0]?.id || 'casamento',
      modalityId: 'roleta_tradicional',
      difficulty: 'facil',
      bibleVersion: defaultBibleVersion,
      origin: 'manual',
      approvalStatus: isAdmin ? 'approved' : 'pending_review',
      createdAt: new Date().toISOString(),
      createdBy: isAdmin ? 'Administrador' : 'Líder',
    });
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const cleanAlts = (editing.alternatives || []).map((a) => a.trim()).filter(Boolean);
    const cleanHints = (editing.hints || []).map((h) => h.trim()).filter(Boolean);
    const bookMeta = BIBLE_BOOKS.find((b) => b.id === editing.bibleRef.bookId) ?? BIBLE_BOOKS[0];
    const normalized: RoletaQuestion = {
      ...editing,
      prompt: editing.prompt.trim(),
      answer: editing.answer.trim(),
      explanation: editing.explanation.trim(),
      alternatives: cleanAlts.length >= 2 ? cleanAlts : undefined,
      hints: cleanHints.length > 0 ? cleanHints : undefined,
      bibleRef: {
        ...editing.bibleRef,
        bookId: bookMeta.id,
        bookName: bookMeta.name,
        label: formatBibleRefLabel({
          bookName: bookMeta.name,
          chapter: editing.bibleRef.chapter,
          verseStart: editing.bibleRef.verseStart,
          verseEnd: editing.bibleRef.verseEnd,
        }),
      },
      readingPlanDays: getReadingPlanDaysForChapter(bookMeta.id, editing.bibleRef.chapter),
      updatedAt: new Date().toISOString(),
    };

    const report = validateRoletaQuestion(
      normalized,
      questions.filter((q) => q.id !== normalized.id)
    );
    if (!report.canPublish) {
      onNotify('Corrija os erros obrigatórios da validação bíblica antes de salvar.');
      return;
    }

    const exists = questions.some((q) => q.id === normalized.id);
    const next = exists
      ? questions.map((q) => (q.id === normalized.id ? normalized : q))
      : [normalized, ...questions];
    onSaveQuestions(next);
    setEditing(null);
    onNotify(exists ? 'Pergunta atualizada no banco.' : 'Nova pergunta adicionada ao banco!');
  };

  const handleToggleApprove = (q: RoletaQuestion) => {
    const nextStatus: RoletaApprovalStatus =
      q.approvalStatus === 'approved' ? 'pending_review' : 'approved';
    onSaveQuestions(
      questions.map((item) =>
        item.id === q.id
          ? { ...item, approvalStatus: nextStatus, updatedAt: new Date().toISOString() }
          : item
      )
    );
    onNotify(
      nextStatus === 'approved'
        ? 'Pergunta aprovada e liberada para sorteio!'
        : 'Pergunta movida para revisão pendente.'
    );
  };

  const handleToggleArchive = (q: RoletaQuestion) => {
    onSaveQuestions(
      questions.map((item) =>
        item.id === q.id
          ? { ...item, archived: !item.archived, updatedAt: new Date().toISOString() }
          : item
      )
    );
    onNotify(q.archived ? 'Pergunta restaurada do arquivo.' : 'Pergunta arquivada.');
  };

  const handleImportFrom1001 = async () => {
    setImporting1001(true);
    try {
      const res = await fetch('/data/bible-qa-1001.json');
      if (!res.ok) throw new Error('Não foi possível carregar o acervo 1001 Perguntas.');
      const payload = (await res.json()) as { items?: Raw1001Item[] };
      const items = Array.isArray(payload.items) ? payload.items : [];
      const existingPromptKeys = new Set(
        questions.map((q) => q.prompt.trim().toLowerCase())
      );

      const imported: RoletaQuestion[] = [];
      for (const raw of items) {
        if (imported.length >= importBatchSize) break;
        const prompt = (raw.question || '').trim();
        const answer = (raw.answer || '').replace(/^R\.\s*/i, '').trim();
        if (prompt.length < 10 || answer.length < 2) continue;
        if (existingPromptKeys.has(prompt.toLowerCase())) continue;

        const refCandidate =
          (raw.bibleReferences && raw.bibleReferences[0]) || answer || prompt;
        const parsedRef = parseBibleRefFromText(refCandidate);
        if (!parsedRef) continue;

        const candidate: RoletaQuestion = {
          id: `q-1001-${raw.number}`,
          prompt,
          answer,
          bibleRef: parsedRef,
          explanation: `Referência bíblica do livro 1001 Perguntas e Respostas (#${raw.number}): ${parsedRef.label}.`,
          categoryId: mapThemeToCategory(raw),
          modalityId: 'roleta_tradicional',
          difficulty: answer.length > 90 ? 'dificil' : answer.length > 40 ? 'intermediaria' : 'facil',
          bibleVersion: defaultBibleVersion,
          origin: '1001',
          readingPlanDays: getReadingPlanDaysForChapter(parsedRef.bookId, parsedRef.chapter),
          approvalStatus: isAdmin ? 'approved' : 'pending_review',
          createdAt: new Date().toISOString(),
          createdBy: 'Acervo 1001 Perguntas',
        };

        const report = validateRoletaQuestion(candidate, [...questions, ...imported]);
        if (!report.canPublish) continue;

        existingPromptKeys.add(prompt.toLowerCase());
        imported.push(candidate);
      }

      if (imported.length === 0) {
        onNotify('Nenhuma nova pergunta inédita encontrada para importar deste lote.');
      } else {
        onSaveQuestions([...imported, ...questions]);
        onNotify(
          `${imported.length} perguntas validadas do livro 1001 Perguntas importadas para o banco!`
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao importar do acervo 1001.');
    } finally {
      setImporting1001(false);
    }
  };

  const handleExportJson = () => {
    const content = exportQuestionBankJson(questions);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'banco-roleta-da-verdade.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Banco de perguntas exportado em JSON.');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedQuestionBankJson(String(reader.result || ''));
      if (!parsed.ok) {
        onNotify(parsed.error);
        return;
      }
      const existingIds = new Set(questions.map((q) => q.id));
      const fresh = parsed.questions.filter((q) => !existingIds.has(q.id));
      if (fresh.length === 0) {
        onNotify('Todas as perguntas do arquivo já existem no banco.');
        return;
      }
      onSaveQuestions([...fresh, ...questions]);
      onNotify(`${fresh.length} perguntas importadas via JSON!`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const counts = useMemo(() => {
    const active = questions.filter((q) => !q.archived);
    return {
      total: active.length,
      approved: active.filter((q) => q.approvalStatus === 'approved').length,
      pending: active.filter((q) => q.approvalStatus !== 'approved').length,
      archived: questions.filter((q) => q.archived).length,
    };
  }, [questions]);

  return (
    <div className="space-y-5" data-testid="roleta-question-bank-panel">
      {/* Header & Actions */}
      <div className="rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <Database className="h-4 w-4" />
              <span>Gestão Editorial &amp; Validação Bíblica</span>
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Banco de Perguntas ({counts.approved} aprovadas · {counts.pending} em revisão)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="roleta-new-question-btn"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-4 py-2 text-xs font-bold text-[#0e0c08] hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Pergunta</span>
            </button>

            <div className="flex items-center overflow-hidden rounded-xl border border-[#4a3a14] bg-[#1c170e]">
              <select
                value={importBatchSize}
                onChange={(e) => setImportBatchSize(Number(e.target.value))}
                className="bg-transparent px-2.5 py-2 text-xs text-[#f5dc8e] focus:outline-none"
                aria-label="Quantidade do acervo 1001"
              >
                <option value={25} className="bg-[#14110b]">+25</option>
                <option value={50} className="bg-[#14110b]">+50</option>
                <option value={100} className="bg-[#14110b]">+100</option>
              </select>
              <button
                type="button"
                data-testid="roleta-import-1001-btn"
                disabled={importing1001}
                onClick={handleImportFrom1001}
                className="inline-flex items-center gap-1.5 border-l border-[#3a3020] px-3 py-2 text-xs font-semibold text-[#f5dc8e] hover:bg-[#261f12] disabled:opacity-50"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{importing1001 ? 'Importando...' : 'Importar do 1001'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#1c170e] px-3 py-2 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#1c170e] px-3 py-2 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportJsonFile}
            />

            <button
              type="button"
              onClick={onResetRepetitionHistory}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3a3020] bg-[#1c170e] px-3 py-2 text-xs font-semibold text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              title="Reiniciar histórico de perguntas já sorteadas"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Zerar Repetições</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8c806a]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pergunta, resposta ou referência..."
              className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] py-2 pl-9 pr-3 text-xs text-[#f7f2e7] placeholder-[#8c806a] focus:border-[#d9b24c] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todas as Categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | RoletaDifficulty)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todas Dificuldades</option>
            <option value="facil">Fácil</option>
            <option value="intermediaria">Intermediária</option>
            <option value="dificil">Difícil</option>
          </select>

          <select
            value={bookFilter}
            onChange={(e) => setBookFilter(e.target.value)}
            className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
          >
            <option value="all">Todos os Livros</option>
            {BIBLE_BOOKS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={150}
              value={chapterFilter}
              onChange={(e) => setChapterFilter(e.target.value)}
              placeholder="Cap."
              className="w-16 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2.5 py-2 text-xs text-[#f7f2e7]"
            />
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | RoletaApprovalStatus | 'archived')
              }
              className="min-w-0 flex-1 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-2.5 py-2 text-xs text-[#f7f2e7]"
            >
              <option value="all">Ativas ({counts.total})</option>
              <option value="approved">Aprovadas ({counts.approved})</option>
              <option value="pending_review">Em Revisão ({counts.pending})</option>
              <option value="archived">Arquivadas ({counts.archived})</option>
            </select>
          </div>
        </div>

        {/* Origin Filter Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#8c806a]">Origem:</span>
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'seed', label: 'Base Oficial' },
              { id: 'manual', label: 'Manual' },
              { id: 'ia', label: 'IA Validada' },
              { id: '1001', label: 'Livro 1001' },
            ] as Array<{ id: 'all' | RoletaQuestionOrigin; label: string }>
          ).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setOriginFilter(o.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                originFilter === o.id
                  ? 'bg-[#d9b24c] text-[#0e0c08]'
                  : 'bg-[#0e0c08] text-[#b9ae98] hover:text-[#f7f2e7]'
              }`}
            >
              {o.label}
            </button>
          ))}
          <span className="ml-auto text-[#b9ae98]">
            Exibindo <strong>{filtered.length}</strong> perguntas
          </span>
        </div>
      </div>

      {/* Question List */}
      <div className="space-y-2.5">
        {filtered.slice(0, 60).map((q) => {
          const cat = catMap.get(q.categoryId);
          return (
            <div
              key={q.id}
              className="rounded-xl border border-[#2c2416] bg-[#14110b] p-4 transition hover:border-[#4a3a14]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className="rounded-md px-2 py-0.5 font-semibold text-white"
                      style={{ backgroundColor: cat?.color || '#7c5c1f' }}
                    >
                      {cat?.name || q.categoryId}
                    </span>
                    <span className="rounded-md border border-[#3a3020] bg-[#1c170e] px-2 py-0.5 font-semibold text-[#f5dc8e]">
                      {q.bibleRef.label} ({q.bibleVersion})
                    </span>
                    <span className="uppercase tracking-wider text-[#b9ae98]">{q.difficulty}</span>
                    <span className="text-[#8c806a]">· origem: {q.origin}</span>
                    {q.approvalStatus === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Aprovada
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400">
                        <ShieldAlert className="h-3 w-3" /> Revisão pendente
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#f7f2e7]">{q.prompt}</p>
                  <p className="text-xs text-[#d9b24c]">
                    <strong>Resposta:</strong> {q.answer}
                  </p>
                  {q.explanation && (
                    <p className="text-xs text-[#b9ae98]">{q.explanation}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleApprove(q)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                      q.approvalStatus === 'approved'
                        ? 'border-emerald-600/40 bg-emerald-950/30 text-emerald-300'
                        : 'border-amber-500/40 bg-amber-950/30 text-amber-300'
                    }`}
                  >
                    {q.approvalStatus === 'approved' ? 'Aprovada' : 'Aprovar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...q,
                        alternatives: q.alternatives?.length ? [...q.alternatives] : ['', '', '', ''],
                        hints: q.hints?.length ? [...q.hints] : ['', ''],
                      })
                    }
                    className="rounded-lg border border-[#3a3020] p-1.5 text-[#c8bda6] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                    title="Editar pergunta"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(q)}
                    className="rounded-lg border border-[#3a3020] p-1.5 text-[#c8bda6] hover:border-rose-400 hover:text-rose-300"
                    title={q.archived ? 'Restaurar' : 'Arquivar'}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-8 text-center text-sm text-[#b9ae98]">
            Nenhuma pergunta encontrada com os filtros selecionados.
          </div>
        )}
      </div>

      {/* Create / Edit Question Modal with Live 7-Step Validation */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveQuestion}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-[#4a3a14] bg-[#14110b] p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif-display text-xl font-bold text-[#f7f2e7]">
                Editor de Pergunta · Validação Bíblica em 7 Etapas
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-[#b9ae98] hover:text-[#f7f2e7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Enunciado da Pergunta *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editing.prompt}
                  onChange={(e) => setEditing({ ...editing, prompt: e.target.value })}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Resposta Correta *
                </label>
                <input
                  required
                  value={editing.answer}
                  onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Livro *</label>
                <select
                  value={editing.bibleRef.bookId}
                  onChange={(e) => {
                    const book =
                      BIBLE_BOOKS.find((b) => b.id === e.target.value) ?? BIBLE_BOOKS[0];
                    setEditing({
                      ...editing,
                      bibleRef: {
                        ...editing.bibleRef,
                        bookId: book.id,
                        bookName: book.name,
                        chapter: 1,
                        label: formatBibleRefLabel({
                          bookName: book.name,
                          chapter: 1,
                          verseStart: editing.bibleRef.verseStart,
                        }),
                      },
                    });
                  }}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                >
                  {BIBLE_BOOKS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Capítulo *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={150}
                    value={editing.bibleRef.chapter}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        bibleRef: {
                          ...editing.bibleRef,
                          chapter: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                    Versículo
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={176}
                    value={editing.bibleRef.verseStart ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        bibleRef: {
                          ...editing.bibleRef,
                          verseStart: e.target.value ? Number(e.target.value) : undefined,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">Categoria</label>
                <select
                  value={editing.categoryId}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Modalidade Sugerida
                </label>
                <select
                  value={editing.modalityId}
                  onChange={(e) =>
                    setEditing({ ...editing, modalityId: e.target.value as RoletaModalityId })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                >
                  {ROLETA_MODALITIES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Dificuldade
                </label>
                <select
                  value={editing.difficulty}
                  onChange={(e) =>
                    setEditing({ ...editing, difficulty: e.target.value as RoletaDifficulty })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                >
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
                  value={editing.bibleVersion}
                  onChange={(e) =>
                    setEditing({ ...editing, bibleVersion: e.target.value as RoletaBibleVersion })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                >
                  <option value="ARA">ARA (Padrão)</option>
                  <option value="ARC">ARC</option>
                  <option value="NVI">NVI</option>
                  <option value="NAA">NAA</option>
                  <option value="NVT">NVT</option>
                  <option value="ACF">ACF</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Explicação Pastoral / Contextual *
                </label>
                <textarea
                  required
                  rows={2}
                  value={editing.explanation}
                  onChange={(e) => setEditing({ ...editing, explanation: e.target.value })}
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Alternativas (opcional — inclua a resposta exata em uma das 4 opções)
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <input
                      key={idx}
                      placeholder={`Alternativa ${String.fromCharCode(65 + idx)}`}
                      value={editing.alternatives?.[idx] || ''}
                      onChange={(e) => {
                        const copy = [...(editing.alternatives || ['', '', '', ''])];
                        copy[idx] = e.target.value;
                        setEditing({ ...editing, alternatives: copy });
                      }}
                      className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                    />
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#b9ae98]">
                  Pistas Progressivas (opcional)
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[0, 1].map((idx) => (
                    <input
                      key={idx}
                      placeholder={`Pista ${idx + 1}`}
                      value={editing.hints?.[idx] || ''}
                      onChange={(e) => {
                        const copy = [...(editing.hints || ['', ''])];
                        copy[idx] = e.target.value;
                        setEditing({ ...editing, hints: copy });
                      }}
                      className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs text-[#f7f2e7]"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Live 7-Step Validation Feedback */}
            {activeValidation && (
              <div className="rounded-xl border border-[#3a3020] bg-[#0e0c08] p-3.5 text-xs">
                <div className="mb-2 flex items-center justify-between font-bold text-[#f5dc8e]">
                  <span>Checklist de Validação Bíblica (7 Etapas)</span>
                  <span
                    className={
                      activeValidation.canPublish ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    {activeValidation.canPublish ? 'Apta para publicação' : 'Pendências encontradas'}
                  </span>
                </div>
                {activeValidation.issues.length === 0 ? (
                  <p className="text-emerald-400">
                    Todas as 7 verificações passaram (livro/capítulo válido, clareza, sem duplicidade).
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {activeValidation.issues.map((issue, idx) => (
                      <li
                        key={`${issue.code}-${idx}`}
                        className={
                          issue.severity === 'error' ? 'text-rose-400' : 'text-amber-300'
                        }
                      >
                        • [{issue.severity === 'error' ? 'Erro' : 'Aviso'}] {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-[#3a3020] px-4 py-2 text-sm text-[#b9ae98]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!activeValidation?.canPublish}
                className="rounded-xl bg-[#d9b24c] px-5 py-2 text-sm font-bold text-[#0e0c08] disabled:opacity-45"
              >
                Salvar no Banco
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
