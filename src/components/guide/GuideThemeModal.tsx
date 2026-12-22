import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Copy, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import { MONTHS_2027 } from '../../data/calendar2027';
import { MonthlyThemePlan, MonthlyThemeStatus } from '../../types/calendar';
import {
  MONTHLY_THEME_STATUS_LABELS,
  makeMonthThemeKey,
  reuseMonthlyThemeTemplate,
} from '../../utils/guidePlannerMath';

interface GuideThemeModalProps {
  isOpen: boolean;
  year: number;
  month: number;
  currentPlan: MonthlyThemePlan | null;
  allPlans: Record<string, MonthlyThemePlan>;
  onClose: () => void;
  onSave: (plan: MonthlyThemePlan) => void;
}

export function GuideThemeModal({
  isOpen,
  year,
  month,
  currentPlan,
  allPlans,
  onClose,
  onSave,
}: GuideThemeModalProps) {
  const monthMeta = MONTHS_2027.find((m) => m.month === month) ?? MONTHS_2027[0];
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [objective, setObjective] = useState('');
  const [mainVerse, setMainVerse] = useState('');
  const [extraVerses, setExtraVerses] = useState('');
  const [guidelines, setGuidelines] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<MonthlyThemeStatus>('publicado');
  const [reuseKey, setReuseKey] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTitle(currentPlan?.title ?? monthMeta.theme);
    setDescription(currentPlan?.description ?? '');
    setObjective(currentPlan?.objective ?? '');
    setMainVerse(currentPlan?.mainVerse ?? '');
    setExtraVerses(currentPlan?.extraVerses ?? '');
    setGuidelines(currentPlan?.guidelines ?? '');
    setImageUrl(currentPlan?.imageUrl ?? '');
    setStatus(currentPlan?.status ?? 'planejamento');
    setReuseKey('');
    setError('');
  }, [isOpen, currentPlan, monthMeta.theme]);

  if (!isOpen) return null;

  const otherThemes = Object.values(allPlans)
    .filter((p) => !(p.year === year && p.month === month))
    .sort((a, b) => a.year - b.year || a.month - b.month);

  const handleApplyTemplate = (key: string) => {
    setReuseKey(key);
    const source = allPlans[key];
    if (!source) return;
    const cloned = reuseMonthlyThemeTemplate(source, year, month);
    setTitle(cloned.title);
    setDescription(cloned.description);
    setObjective(cloned.objective);
    setMainVerse(cloned.mainVerse);
    setExtraVerses(cloned.extraVerses);
    setGuidelines(cloned.guidelines);
    setImageUrl(cloned.imageUrl ?? '');
    setStatus('planejamento');
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const submitWithStatus = (targetStatus: MonthlyThemeStatus) => {
    if (title.trim().length < 2) {
      setError('Informe o título do tema mensal.');
      return;
    }
    const plan: MonthlyThemePlan = {
      id: makeMonthThemeKey(year, month),
      year,
      month,
      title: title.trim(),
      description: description.trim(),
      objective: objective.trim(),
      mainVerse: mainVerse.trim(),
      extraVerses: extraVerses.trim(),
      guidelines: guidelines.trim(),
      imageUrl: imageUrl.trim() || undefined,
      status: targetStatus,
      updatedAt: new Date().toISOString(),
    };
    onSave(plan);
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitWithStatus(status);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-theme-modal-title"
      data-testid="guide-theme-modal"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#d6c39a] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#4a3a14] dark:bg-[#080808]">
        <div className="flex items-start justify-between gap-3 border-b border-[#efe6d2] pb-3.5 dark:border-[#241c0c]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                Tema do Mês · {monthMeta.name} de {year}
              </span>
            </div>
            <h2
              id="guide-theme-modal-title"
              className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
            >
              Configurar Tema Mensal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configuração de tema"
            className="rounded-lg border border-[#d6c39a] p-1.5 text-[#6b5f4d] hover:text-[#1e1b14] dark:border-[#4a3a14] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Reuse template */}
          {otherThemes.length > 0 && (
            <div className="rounded-xl border border-[#efe6d2] bg-[#faf7f0] p-3 dark:border-[#2b220d] dark:bg-black">
              <label
                htmlFor="theme-reuse-select"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#7a540e] dark:text-[#f5dc8e]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reutilizar tema de outro período como modelo (opcional)</span>
              </label>
              <select
                id="theme-reuse-select"
                value={reuseKey}
                onChange={(e) => handleApplyTemplate(e.target.value)}
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-[#0d0d0d] dark:text-[#f5efe0]"
              >
                <option value="">Selecionar tema anterior...</option>
                {otherThemes.map((t) => {
                  const mName = MONTHS_2027.find((m) => m.month === t.month)?.name ?? `Mês ${t.month}`;
                  return (
                    <option key={t.id} value={t.id}>
                      {mName}/{t.year} — {t.title}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label
                htmlFor="theme-title-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Título do tema mensal *
              </label>
              <input
                id="theme-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ex.: Amor que fortalece a família"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="theme-status-select"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Situação
              </label>
              <select
                id="theme-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as MonthlyThemeStatus)}
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              >
                {(Object.entries(MONTHLY_THEME_STATUS_LABELS) as [MonthlyThemeStatus, string][]).map(
                  ([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="theme-desc-input"
              className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
            >
              Descrição ou apresentação do tema
            </label>
            <textarea
              id="theme-desc-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Apresente a direção espiritual deste mês para o grupo de casais..."
              className="w-full rounded-lg border border-[#d6c39a] bg-white p-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
            />
          </div>

          <div>
            <label
              htmlFor="theme-objective-input"
              className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
            >
              Objetivo espiritual e prático
            </label>
            <textarea
              id="theme-objective-input"
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="O que desejamos cultivar nos casamentos durante este mês?"
              className="w-full rounded-lg border border-[#d6c39a] bg-white p-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="theme-main-verse"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Versículo principal
              </label>
              <input
                id="theme-main-verse"
                type="text"
                value={mainVerse}
                onChange={(e) => setMainVerse(e.target.value)}
                placeholder="Ex.: 1 Coríntios 13:4-7"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              />
            </div>

            <div>
              <label
                htmlFor="theme-extra-verses"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Referências bíblicas complementares
              </label>
              <input
                id="theme-extra-verses"
                type="text"
                value={extraVerses}
                onChange={(e) => setExtraVerses(e.target.value)}
                placeholder="Ex.: Efésios 5:25; Colossenses 3:14"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="theme-guidelines"
              className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
            >
              Orientações gerais para os encontros
            </label>
            <textarea
              id="theme-guidelines"
              rows={2}
              value={guidelines}
              onChange={(e) => setGuidelines(e.target.value)}
              placeholder="Diretrizes para anfitriões, louvor, intercessão e dinâmica do mês..."
              className="w-full rounded-lg border border-[#d6c39a] bg-white p-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
            />
          </div>

          {/* Optional illustrative image */}
          <div className="rounded-xl border border-[#efe6d2] p-3 dark:border-[#2b220d]">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              <ImageIcon className="h-3.5 w-3.5 text-[#9a6f18] dark:text-[#d9b24c]" />
              <span>Imagem ilustrativa opcional</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-12">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Cole o link da imagem ou envie um arquivo..."
                className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] sm:col-span-8 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <label className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-3 text-xs font-medium text-[#7a540e] hover:border-[#9a6f18] sm:col-span-4 dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]">
                <span>Enviar imagem</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            </div>
            {imageUrl && (
              <div className="mt-2.5 flex items-center gap-3">
                <img
                  src={imageUrl}
                  alt={`Prévia do tema ${title}`}
                  className="h-14 w-24 rounded-lg border border-[#d6c39a] object-cover dark:border-[#4a3a14]"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-xs text-red-600 hover:underline dark:text-red-400"
                >
                  Remover imagem
                </button>
              </div>
            )}
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#efe6d2] pt-4 dark:border-[#241c0c]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-[#d6c39a] px-4 py-1.5 text-xs font-medium text-[#4a4235] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:text-[#c8bfa8]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => submitWithStatus('planejamento')}
              className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-4 py-1.5 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              Salvar como rascunho
            </button>
            <button
              type="button"
              data-testid="save-publish-theme-btn"
              onClick={() => submitWithStatus('publicado')}
              className="min-h-[38px] rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              Publicar tema no calendário
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
