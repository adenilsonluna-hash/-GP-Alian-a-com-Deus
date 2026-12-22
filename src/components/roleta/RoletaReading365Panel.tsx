import React, { useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  Filter,
  Play,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { BIBLE_BOOKS } from '../../data/bibleBooks';
import {
  Reading365FilterConfig,
  Reading365MixMode,
  Reading365ScopeType,
  Reading365Strategy,
  RoletaQuestion,
} from '../../types/roleta';
import {
  filterQuestionsByReading365,
  resolveReading365Scope,
  summarizeScopeBooks,
} from '../../utils/roletaReading365';

interface RoletaReading365PanelProps {
  config: Reading365FilterConfig;
  readingStartDate: string;
  questions: RoletaQuestion[];
  onChangeConfig: (next: Reading365FilterConfig) => void;
  onStartReadingRound: () => void;
  onGenerateAiForScope: (scopeLabel: string, allowedChapters: string[]) => void;
}

const MONTH_OPTIONS = [
  { value: 1, label: 'Janeiro' },
  { value: 2, label: 'Fevereiro' },
  { value: 3, label: 'Março' },
  { value: 4, label: 'Abril' },
  { value: 5, label: 'Maio' },
  { value: 6, label: 'Junho' },
  { value: 7, label: 'Julho' },
  { value: 8, label: 'Agosto' },
  { value: 9, label: 'Setembro' },
  { value: 10, label: 'Outubro' },
  { value: 11, label: 'Novembro' },
  { value: 12, label: 'Dezembro' },
];

const STRATEGY_CARDS: Array<{
  id: Reading365Strategy;
  scopeType: Reading365ScopeType;
  title: string;
  desc: string;
}> = [
  {
    id: 'dia',
    scopeType: 'day',
    title: 'Leitura do Dia',
    desc: 'Foca exatamente nos capítulos de um único dia do plano 365.',
  },
  {
    id: 'semanal',
    scopeType: 'week',
    title: 'Revisão Semanal',
    desc: 'Reúne os 7 dias da semana escolhida do plano anual.',
  },
  {
    id: 'mensal',
    scopeType: 'month',
    title: 'Revisão Mensal',
    desc: 'Cobre todos os livros e capítulos lidos no mês selecionado.',
  },
  {
    id: 'acumulativa',
    scopeType: 'range',
    title: 'Acumulativa / Período',
    desc: 'Revisão progressiva do início até a data ou intervalo escolhido.',
  },
];

export const RoletaReading365Panel: React.FC<RoletaReading365PanelProps> = ({
  config,
  readingStartDate,
  questions,
  onChangeConfig,
  onStartReadingRound,
  onGenerateAiForScope,
}) => {
  const resolvedScope = useMemo(
    () => resolveReading365Scope(config, readingStartDate),
    [config, readingStartDate]
  );

  const booksSummary = useMemo(() => summarizeScopeBooks(resolvedScope), [resolvedScope]);

  const approvedQuestions = useMemo(
    () => questions.filter((q) => !q.archived && q.approvalStatus === 'approved'),
    [questions]
  );

  const matchingQuestions = useMemo(
    () => filterQuestionsByReading365(approvedQuestions, resolvedScope, config).combinedPool,
    [approvedQuestions, resolvedScope, config]
  );

  const exclusiveCount = useMemo(
    () =>
      filterQuestionsByReading365(approvedQuestions, resolvedScope, {
        ...config,
        mixMode: 'exclusive_reading',
      }).readingMatches.length,
    [approvedQuestions, resolvedScope, config]
  );

  const selectedBook = useMemo(
    () => BIBLE_BOOKS.find((b) => b.id === (config.bookId || 'gn')) ?? BIBLE_BOOKS[0],
    [config.bookId]
  );

  const handleStrategySelect = (strategy: Reading365Strategy, defaultScope: Reading365ScopeType) => {
    onChangeConfig({
      ...config,
      strategy,
      scopeType: defaultScope,
      mixMode: strategy === 'acumulativa' ? 'cumulative' : config.mixMode,
    });
  };

  return (
    <div className="space-y-6" data-testid="roleta-reading365-panel">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#19150d] via-[#12100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <BookOpen className="h-4 w-4" />
              <span>Modo A · Integração com Leitura Bíblica 365 Dias</span>
            </div>
            <h2 className="font-serif-display text-2xl font-bold text-[#f7f2e7]">
              Revisão Dinâmica da Leitura Anual
            </h2>
            <p className="max-w-2xl text-sm text-[#c8bda6]">
              Seleciona automaticamente os capítulos do plano anual do grupo (somente leitura, sem
              alterar o progresso marcado na aba Leitura 365).
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                onGenerateAiForScope(
                  resolvedScope.label,
                  resolvedScope.allowedChapters.map((c) => `${c.bookName} ${c.chapter}`)
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#4a3a14] bg-[#1c170e] px-4 py-2.5 text-sm font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c] hover:bg-[#261f12]"
            >
              <Sparkles className="h-4 w-4" />
              <span>Criar Perguntas com IA</span>
            </button>
            <button
              type="button"
              data-testid="roleta-start-reading365-btn"
              onClick={onStartReadingRound}
              disabled={matchingQuestions.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88928] px-5 py-2.5 text-sm font-bold text-[#0e0c08] shadow-lg shadow-[#d9b24c]/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Iniciar Rodada da Leitura 365</span>
            </button>
          </div>
        </div>
      </div>

      {/* Strategy Selector */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STRATEGY_CARDS.map((card) => {
          const active = config.strategy === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleStrategySelect(card.id, card.scopeType)}
              className={`rounded-xl border p-4 text-left transition ${
                active
                  ? 'border-[#d9b24c] bg-[#211a0e] shadow-md shadow-[#d9b24c]/10'
                  : 'border-[#2c2416] bg-[#14110b] hover:border-[#4a3a14]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#f7f2e7]">{card.title}</span>
                {active && <CheckCircle2 className="h-4 w-4 text-[#d9b24c]" />}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#b9ae98]">{card.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Detailed Filter Controls + Live Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Controls */}
        <div className="space-y-4 rounded-2xl border border-[#2c2416] bg-[#14110b] p-5 lg:col-span-7">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f5dc8e]">
            <Filter className="h-4 w-4" />
            <span>Recorte Bíblico do Plano 365</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Tipo de Filtro
              </label>
              <select
                data-testid="roleta-r365-scope-type"
                value={config.scopeType}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    scopeType: e.target.value as Reading365ScopeType,
                  })
                }
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
              >
                <option value="month">Por Mês</option>
                <option value="week">Por Semana (1–52)</option>
                <option value="day">Por Dia do Plano (1–365)</option>
                <option value="range">Por Intervalo de Datas</option>
                <option value="book">Por Livro Bíblico</option>
                <option value="chapter">Por Capítulo Específico</option>
                <option value="year">Ano Inteiro (365 dias)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Ano de Referência
              </label>
              <input
                type="number"
                min={2024}
                max={2035}
                value={config.year}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    year: Math.max(2024, Math.min(2035, Number(e.target.value) || 2027)),
                  })
                }
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>

            {config.scopeType === 'month' && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                  Mês da Leitura
                </label>
                <select
                  data-testid="roleta-r365-month"
                  value={config.month ?? 1}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      month: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label} de {config.year}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {config.scopeType === 'week' && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                  Semana do Plano (1 a 52)
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={config.week ?? 1}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      week: Math.max(1, Math.min(52, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            )}

            {config.scopeType === 'day' && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                  Dia do Plano (1 a 365)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={config.day ?? 1}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      day: Math.max(1, Math.min(365, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            )}

            {config.scopeType === 'range' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                    Data Inicial
                  </label>
                  <input
                    type="date"
                    value={config.startDateIso || `${config.year}-01-01`}
                    onChange={(e) =>
                      onChangeConfig({ ...config, startDateIso: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                    Data Final
                  </label>
                  <input
                    type="date"
                    value={config.endDateIso || `${config.year}-01-30`}
                    onChange={(e) =>
                      onChangeConfig({ ...config, endDateIso: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </>
            )}

            {(config.scopeType === 'book' || config.scopeType === 'chapter') && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                    Livro da Bíblia
                  </label>
                  <select
                    value={config.bookId || 'gn'}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        bookId: e.target.value,
                        chapter: 1,
                      })
                    }
                    className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                  >
                    {BIBLE_BOOKS.map((book) => (
                      <option key={book.id} value={book.id}>
                        {book.name} ({book.chaptersCount} cap.)
                      </option>
                    ))}
                  </select>
                </div>
                {config.scopeType === 'chapter' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                      Capítulo (1 a {selectedBook.chaptersCount})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedBook.chaptersCount}
                      value={config.chapter ?? 1}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          chapter: Math.max(
                            1,
                            Math.min(selectedBook.chaptersCount, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2.5 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Mix Mode Selector */}
          <div className="border-t border-[#2c2416] pt-4">
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
              Política de Seleção das Perguntas
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  {
                    id: 'exclusive_reading',
                    title: 'Exclusivo Leitura',
                    desc: '100% dos capítulos selecionados',
                  },
                  {
                    id: 'mixed',
                    title: 'Modo Misto',
                    desc: 'Mistura Leitura 365 + Geral',
                  },
                  {
                    id: 'cumulative',
                    title: 'Acumulativa',
                    desc: 'Inclui todo o conteúdo lido até o limite',
                  },
                ] as Array<{ id: Reading365MixMode; title: string; desc: string }>
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, mixMode: option.id })}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    config.mixMode === option.id
                      ? 'border-[#d9b24c] bg-[#211a0e] text-[#f7f2e7]'
                      : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98] hover:border-[#4a3a14]'
                  }`}
                >
                  <div className="text-xs font-bold">{option.title}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">{option.desc}</div>
                </button>
              ))}
            </div>

            {config.mixMode === 'mixed' && (
              <div className="mt-3 rounded-xl border border-[#2c2416] bg-[#0e0c08] p-3">
                <div className="flex items-center justify-between text-xs text-[#f5dc8e]">
                  <span>Proporção da Leitura 365 no Modo Misto</span>
                  <span className="font-bold">
                    {config.readingPercentage}% Leitura · {100 - config.readingPercentage}% Geral
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={90}
                  step={10}
                  value={config.readingPercentage}
                  onChange={(e) =>
                    onChangeConfig({ ...config, readingPercentage: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-[#d9b24c]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Resolved Scope Preview */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#4a3a14] bg-[#14110b] p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Recorte Resolvido</span>
                </div>
                <h3
                  className="mt-1 font-serif-display text-lg font-bold text-[#f7f2e7]"
                  data-testid="roleta-r365-scope-label"
                >
                  {resolvedScope.label}
                </h3>
                <p className="text-xs text-[#b9ae98]">{resolvedScope.dateRangeLabel}</p>
              </div>
              <div className="rounded-xl border border-[#4a3a14] bg-[#1e180d] px-3 py-2 text-right">
                <div className="text-xl font-bold text-[#f5dc8e]" data-testid="roleta-r365-match-count">
                  {matchingQuestions.length}
                </div>
                <div className="text-[11px] text-[#b9ae98]">perguntas prontas</div>
              </div>
            </div>

            {/* Books & Chapters Summary */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                Livros e Capítulos Cobertos ({resolvedScope.allowedChapters.length} capítulos)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {booksSummary.slice(0, 10).map((label) => (
                  <span
                    key={label}
                    className="rounded-lg border border-[#3a3020] bg-[#1c170e] px-2.5 py-1 text-xs font-medium text-[#f5dc8e]"
                  >
                    {label}
                  </span>
                ))}
                {booksSummary.length > 10 && (
                  <span className="rounded-lg border border-[#2c2416] bg-[#0e0c08] px-2.5 py-1 text-xs text-[#b9ae98]">
                    +{booksSummary.length - 10} livros
                  </span>
                )}
              </div>
            </div>

            {/* Passages Preview */}
            {resolvedScope.passages.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#b9ae98]">
                  Trechos do Plano ({resolvedScope.passages.length} dia(s))
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[#2c2416] bg-[#0e0c08] p-2.5">
                  {resolvedScope.passages.slice(0, 12).map((p) => (
                    <div
                      key={p.day}
                      className="flex items-center justify-between border-b border-[#1d1810] py-1 text-xs last:border-b-0"
                    >
                      <span className="font-mono text-[#b9ae98]">
                        Dia {p.day} ({p.shortDate})
                      </span>
                      <span className="font-semibold text-[#f7f2e7]">{p.passage}</span>
                    </div>
                  ))}
                  {resolvedScope.passages.length > 12 && (
                    <div className="pt-1 text-center text-[11px] text-[#b9ae98]">
                      ... e mais {resolvedScope.passages.length - 12} dia(s) neste período
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {exclusiveCount === 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                Ainda não há perguntas exclusivas cadastradas para estes capítulos exatos. Use{' '}
                <strong>Criar Perguntas com IA</strong> para gerar questões validadas ou selecione o{' '}
                <strong>Modo Misto</strong>.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
