import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { MONTHS_2027 } from '../../data/calendar2027';
import { CalendarEvent, GroupCouple, MeetingStudyPlan, StudyStatus } from '../../types/calendar';
import { formatShortDate } from '../../utils/calendarMath';
import { buildMemberDirectoryOptions } from '../../utils/memberSync';

interface GuideStudyEditorModalProps {
  isOpen: boolean;
  year: number;
  month: number;
  monthThemeTitle: string;
  monthMeetings: CalendarEvent[];
  couples?: GroupCouple[];
  studyToEdit: MeetingStudyPlan | null;
  defaultOrder: number;
  onClose: () => void;
  onSave: (study: MeetingStudyPlan) => void;
}

export function GuideStudyEditorModal({
  isOpen,
  year,
  month,
  monthThemeTitle,
  monthMeetings,
  couples = [],
  studyToEdit,
  defaultOrder,
  onClose,
  onSave,
}: GuideStudyEditorModalProps) {
  const monthMeta = MONTHS_2027.find((m) => m.month === month) ?? MONTHS_2027[0];
  const memberCatalog = useMemo(() => buildMemberDirectoryOptions(couples), [couples]);

  const [order, setOrder] = useState(defaultOrder);
  const [eventId, setEventId] = useState('');
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const [subtheme, setSubtheme] = useState('');
  const [objective, setObjective] = useState('');
  const [mainBibleText, setMainBibleText] = useState('');
  const [extraReferences, setExtraReferences] = useState('');
  const [introduction, setIntroduction] = useState('');
  const [development, setDevelopment] = useState('');
  const [keyTopicsText, setKeyTopicsText] = useState('');
  const [discussionQuestionsText, setDiscussionQuestionsText] = useState('');
  const [practicalApplication, setPracticalApplication] = useState('');
  const [conclusion, setConclusion] = useState('');
  const [prayerSuggestion, setPrayerSuggestion] = useState('');
  const [minister, setMinister] = useState('');
  const [attachmentNote, setAttachmentNote] = useState('');
  const [status, setStatus] = useState<StudyStatus>('publicado');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (studyToEdit) {
      setOrder(studyToEdit.order);
      setEventId(studyToEdit.eventId ?? '');
      setDate(studyToEdit.date ?? '');
      setTitle(studyToEdit.title);
      setSubtheme(studyToEdit.subtheme);
      setObjective(studyToEdit.objective);
      setMainBibleText(studyToEdit.mainBibleText);
      setExtraReferences(studyToEdit.extraReferences);
      setIntroduction(studyToEdit.introduction);
      setDevelopment(studyToEdit.development);
      setKeyTopicsText(studyToEdit.keyTopics.join('\n'));
      setDiscussionQuestionsText(studyToEdit.discussionQuestions.join('\n'));
      setPracticalApplication(studyToEdit.practicalApplication);
      setConclusion(studyToEdit.conclusion);
      setPrayerSuggestion(studyToEdit.prayerSuggestion);
      setMinister(studyToEdit.minister);
      setAttachmentNote(studyToEdit.attachmentNote);
      setStatus(studyToEdit.status);
    } else {
      setOrder(defaultOrder);
      setEventId('');
      setDate('');
      setTitle('');
      setSubtheme(`${defaultOrder}ª reunião`);
      setObjective('');
      setMainBibleText('');
      setExtraReferences('');
      setIntroduction('');
      setDevelopment('');
      setKeyTopicsText('');
      setDiscussionQuestionsText('');
      setPracticalApplication('');
      setConclusion('');
      setPrayerSuggestion('');
      setMinister('');
      setAttachmentNote('');
      setStatus('publicado');
    }
    setError('');
  }, [isOpen, studyToEdit, defaultOrder]);

  if (!isOpen) return null;

  const handleSelectMeeting = (nextEventId: string) => {
    setEventId(nextEventId);
    const found = monthMeetings.find((m) => m.id === nextEventId);
    if (found) {
      setDate(found.date);
      if (!minister && found.minister) setMinister(found.minister);
    }
  };

  const buildStudyPayload = (targetStatus: StudyStatus): MeetingStudyPlan | null => {
    if (title.trim().length < 2) {
      setError('Informe o título do estudo.');
      return null;
    }
    const splitLines = (raw: string) =>
      raw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    const linkedMeeting = monthMeetings.find((m) => m.id === eventId);

    return {
      id: studyToEdit?.id ?? `study-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      year,
      month,
      order: Math.max(1, order),
      eventId: eventId || undefined,
      date: linkedMeeting?.date || date || undefined,
      title: title.trim(),
      subtheme: subtheme.trim(),
      objective: objective.trim(),
      mainBibleText: mainBibleText.trim(),
      extraReferences: extraReferences.trim(),
      introduction: introduction.trim(),
      development: development.trim(),
      keyTopics: splitLines(keyTopicsText),
      discussionQuestions: splitLines(discussionQuestionsText),
      practicalApplication: practicalApplication.trim(),
      conclusion: conclusion.trim(),
      prayerSuggestion: prayerSuggestion.trim(),
      minister: minister.trim(),
      attachmentNote: attachmentNote.trim(),
      status: targetStatus,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSaveStatus = (targetStatus: StudyStatus) => {
    const payload = buildStudyPayload(targetStatus);
    if (!payload) return;
    onSave(payload);
    onClose();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSaveStatus(status);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-study-modal-title"
      data-testid="guide-study-modal"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#d6c39a] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#4a3a14] dark:bg-[#080808]">
        <div className="flex items-start justify-between gap-3 border-b border-[#efe6d2] pb-3.5 dark:border-[#241c0c]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#9a6f18] dark:text-[#d9b24c]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>
                Estudo Bíblico · {monthMeta.name}/{year} · Tema: {monthThemeTitle}
              </span>
            </div>
            <h2
              id="guide-study-modal-title"
              className="font-serif-display mt-1 text-2xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
            >
              {studyToEdit ? 'Editar Estudo da Reunião' : 'Cadastrar Estudo no Mês'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor de estudo"
            className="rounded-lg border border-[#d6c39a] p-1.5 text-[#6b5f4d] hover:text-[#1e1b14] dark:border-[#4a3a14] dark:text-[#c8bfa8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Identification & meeting link */}
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <label
                htmlFor="study-order"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Encontro nº
              </label>
              <input
                id="study-order"
                type="number"
                min={1}
                max={20}
                value={order}
                onChange={(e) => setOrder(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            <div className="sm:col-span-6">
              <label
                htmlFor="study-meeting-select"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Reunião vinculada no calendário
              </label>
              <select
                id="study-meeting-select"
                value={eventId}
                onChange={(e) => handleSelectMeeting(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                <option value="">Sem vínculo específico (somente na sequência do mês)</option>
                {monthMeetings.map((m) => (
                  <option key={m.id} value={m.id}>
                    {formatShortDate(m.date)} · {m.time} — {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="study-date-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Data prevista
              </label>
              <input
                id="study-date-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label
                htmlFor="study-title-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Título do estudo *
              </label>
              <input
                id="study-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ex.: O amor como fundamento do casamento"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] focus:border-[#9a6f18] focus:outline-none dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
              />
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="study-subtheme-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Subtema
              </label>
              <input
                id="study-subtheme-input"
                type="text"
                value={subtheme}
                onChange={(e) => setSubtheme(e.target.value)}
                placeholder="Ex.: Aliança, paciência e serviço mútuo"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="study-main-bible"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Texto bíblico principal
              </label>
              <input
                id="study-main-bible"
                type="text"
                value={mainBibleText}
                onChange={(e) => setMainBibleText(e.target.value)}
                placeholder="Ex.: 1 Coríntios 13:4-7"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-extra-refs"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Referências complementares
              </label>
              <input
                id="study-extra-refs"
                type="text"
                value={extraReferences}
                onChange={(e) => setExtraReferences(e.target.value)}
                placeholder="Ex.: Ef 5:22-33; Cl 3:18-19"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-minister-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Responsável pela ministração
              </label>
              <input
                id="study-minister-input"
                list="guide-study-members-datalist"
                type="text"
                value={minister}
                onChange={(e) => setMinister(e.target.value)}
                placeholder="Nome do ministrante ou casal"
                className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <datalist id="guide-study-members-datalist">
                {memberCatalog.all.map((opt) => (
                  <option key={opt.key} value={opt.label}>
                    {opt.code ? `#${opt.code}` : undefined}
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label
              htmlFor="study-objective-input"
              className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
            >
              Objetivo do estudo
            </label>
            <input
              id="study-objective-input"
              type="text"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Qual transformação prática este encontro busca gerar nos casais?"
              className="min-h-[40px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="study-intro-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Introdução
              </label>
              <textarea
                id="study-intro-input"
                rows={3}
                value={introduction}
                onChange={(e) => setIntroduction(e.target.value)}
                placeholder="Abertura e contextualização do estudo..."
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-dev-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Desenvolvimento do estudo
              </label>
              <textarea
                id="study-dev-input"
                rows={3}
                value={development}
                onChange={(e) => setDevelopment(e.target.value)}
                placeholder="Exposição bíblica e reflexões centrais..."
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="study-topics-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Tópicos principais (um por linha)
              </label>
              <textarea
                id="study-topics-input"
                rows={3}
                value={keyTopicsText}
                onChange={(e) => setKeyTopicsText(e.target.value)}
                placeholder={'1. Fundamento bíblico\n2. Desafios cotidianos\n3. Compromisso mútuo'}
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-questions-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Perguntas para discussão entre os casais (uma por linha)
              </label>
              <textarea
                id="study-questions-input"
                rows={3}
                value={discussionQuestionsText}
                onChange={(e) => setDiscussionQuestionsText(e.target.value)}
                placeholder={'Como praticamos este princípio em casa?\nQual passo podemos dar esta semana?'}
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="study-application-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Aplicação prática para a vida conjugal
              </label>
              <textarea
                id="study-application-input"
                rows={2}
                value={practicalApplication}
                onChange={(e) => setPracticalApplication(e.target.value)}
                placeholder="Desafio prático da semana para cada casal..."
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-conclusion-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Conclusão
              </label>
              <textarea
                id="study-conclusion-input"
                rows={2}
                value={conclusion}
                onChange={(e) => setConclusion(e.target.value)}
                placeholder="Síntese final e encorajamento..."
                className="w-full rounded-lg border border-[#d6c39a] bg-white p-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="study-prayer-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Sugestão de oração
              </label>
              <input
                id="study-prayer-input"
                type="text"
                value={prayerSuggestion}
                onChange={(e) => setPrayerSuggestion(e.target.value)}
                placeholder="Ex.: Oração de mãos dadas pedindo renovo e unidade no lar"
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
            <div>
              <label
                htmlFor="study-attachment-input"
                className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]"
              >
                Material complementar ou link de anexo
              </label>
              <input
                id="study-attachment-input"
                type="text"
                value={attachmentNote}
                onChange={(e) => setAttachmentNote(e.target.value)}
                placeholder="Ex.: Apostila PDF pág. 12 ou link de vídeo"
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#efe6d2] pt-4 dark:border-[#241c0c]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-[#d6c39a] px-4 py-1.5 text-xs font-medium text-[#4a4235] dark:border-[#4a3a14] dark:text-[#c8bfa8]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => handleSaveStatus('rascunho')}
              className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-[#faf7f0] px-4 py-1.5 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
            >
              Salvar como rascunho
            </button>
            <button
              type="button"
              data-testid="save-publish-study-btn"
              onClick={() => handleSaveStatus('publicado')}
              className="min-h-[38px] rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              Publicar estudo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
