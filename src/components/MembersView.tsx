import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Cake,
  CalendarCheck,
  CalendarOff,
  Check,
  Edit3,
  Heart,
  HeartHandshake,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  CoupleCareProfile,
  FamilyMemberInfo,
  GroupCouple,
  LeadershipConfig,
} from '../types/calendar';
import {
  BirthDateFormatMode,
  CoupleLoyaltySummary,
  buildCoupleDisplayName,
  detectBirthDateMode,
  formatBirthDateBr,
  formatBirthDateByMode,
  formatFullBirthDateBr,
  getCoupleFirstNames,
  parseFlexibleBirthDate,
} from '../utils/loyaltyMath';
import {
  INTEGRATION_LEVEL_LABELS,
  computeCoupleAttendanceInsights,
  countMembersAndFamily,
} from '../utils/pastoralMath';
import { CoupleCareDrawer } from './CoupleCareDrawer';

interface MembersViewProps {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  leadership: LeadershipConfig;
  loyaltyRanking: CoupleLoyaltySummary[];
  canAccessCare?: boolean;
  initialCareCoupleId?: string | null;
  onClearInitialCareCouple?: () => void;
  onSaveCouple: (couple: Omit<GroupCouple, 'id'>, editingId: string | null) => void;
  onUpdateCoupleCare: (coupleId: string, profile: CoupleCareProfile) => void;
  onToggleCoupleActive: (coupleId: string) => void;
  onRemoveCouple: (coupleId: string) => void;
}

interface FamilyDraftRow {
  id: string;
  name: string;
  relationship: string;
  birthDate: string;
  birthMode: BirthDateFormatMode;
  showBirthdayInCalendar: boolean;
}

interface CoupleFormState {
  spouse1Name: string;
  spouse1BirthDate: string;
  spouse1BirthMode: BirthDateFormatMode;
  spouse1Phone: string;
  spouse1ShowBirthday: boolean;
  spouse2Name: string;
  spouse2BirthDate: string;
  spouse2BirthMode: BirthDateFormatMode;
  spouse2Phone: string;
  spouse2ShowBirthday: boolean;
  address: string;
  weddingDate: string;
  weddingDateMode: BirthDateFormatMode;
  showWeddingInCalendar: boolean;
  joinedDate: string;
  joinedDateMode: BirthDateFormatMode;
  notes: string;
  familyMembers: FamilyDraftRow[];
}

const RELATIONSHIP_OPTIONS = [
  'Filho(a)',
  'Neto(a)',
  'Mãe',
  'Pai',
  'Sogro(a)',
  'Irmão(ã)',
  'Familiar',
];

const EMPTY_FORM: CoupleFormState = {
  spouse1Name: '',
  spouse1BirthDate: '',
  spouse1BirthMode: 'full',
  spouse1Phone: '',
  spouse1ShowBirthday: true,
  spouse2Name: '',
  spouse2BirthDate: '',
  spouse2BirthMode: 'full',
  spouse2Phone: '',
  spouse2ShowBirthday: true,
  address: '',
  weddingDate: '',
  weddingDateMode: 'full',
  showWeddingInCalendar: true,
  joinedDate: '',
  joinedDateMode: 'full',
  notes: '',
  familyMembers: [],
};

function coupleToFormState(couple: GroupCouple): CoupleFormState {
  const familyDrafts: FamilyDraftRow[] = (couple.familyMembers ?? []).map((fm) => ({
    id: fm.id,
    name: fm.name,
    relationship: fm.relationship || 'Filho(a)',
    birthDate: formatFullBirthDateBr(fm.birthDate),
    birthMode: detectBirthDateMode(fm.birthDate),
    showBirthdayInCalendar: fm.showBirthdayInCalendar,
  }));

  if (couple.spouse1 || couple.spouse2) {
    return {
      spouse1Name: couple.spouse1?.name ?? '',
      spouse1BirthDate: formatFullBirthDateBr(couple.spouse1?.birthDate),
      spouse1BirthMode: detectBirthDateMode(couple.spouse1?.birthDate),
      spouse1Phone: couple.spouse1?.phone ?? couple.phone ?? '',
      spouse1ShowBirthday: couple.spouse1?.showBirthdayInCalendar !== false,
      spouse2Name: couple.spouse2?.name ?? '',
      spouse2BirthDate: formatFullBirthDateBr(couple.spouse2?.birthDate),
      spouse2BirthMode: detectBirthDateMode(couple.spouse2?.birthDate),
      spouse2Phone: couple.spouse2?.phone ?? '',
      spouse2ShowBirthday: couple.spouse2?.showBirthdayInCalendar !== false,
      address: couple.address ?? '',
      weddingDate: formatFullBirthDateBr(couple.weddingDate),
      weddingDateMode: detectBirthDateMode(couple.weddingDate),
      showWeddingInCalendar: couple.showWeddingInCalendar !== false,
      joinedDate: formatFullBirthDateBr(couple.joinedDate),
      joinedDateMode: detectBirthDateMode(couple.joinedDate),
      notes: couple.notes ?? '',
      familyMembers: familyDrafts,
    };
  }

  const parts = couple.names.split(/\s+e\s+|\s*&\s*/i).map((s) => s.trim());
  return {
    spouse1Name: parts[0] ?? couple.names,
    spouse1BirthDate: '',
    spouse1BirthMode: 'full',
    spouse1Phone: couple.phone ?? '',
    spouse1ShowBirthday: true,
    spouse2Name: parts.slice(1).join(' e '),
    spouse2BirthDate: '',
    spouse2BirthMode: 'full',
    spouse2Phone: '',
    spouse2ShowBirthday: true,
    address: couple.address ?? '',
    weddingDate: formatFullBirthDateBr(couple.weddingDate),
    weddingDateMode: detectBirthDateMode(couple.weddingDate),
    showWeddingInCalendar: couple.showWeddingInCalendar !== false,
    joinedDate: formatFullBirthDateBr(couple.joinedDate),
    joinedDateMode: detectBirthDateMode(couple.joinedDate),
    notes: couple.notes ?? '',
    familyMembers: familyDrafts,
  };
}

function CalendarVisibilityToggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2f2510] bg-black px-2.5 py-1.5">
      <span className="text-[11px] text-[#cfc6b0]">Exibir este aniversário no calendário?</span>
      <div
        role="group"
        aria-label={label}
        className="inline-flex rounded-md border border-[#4a3a14] bg-black p-0.5"
      >
        <button
          type="button"
          aria-pressed={value}
          onClick={() => onChange(true)}
          className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            value ? 'bg-[#1e7f46] text-white' : 'text-[#c8bfa8] hover:text-[#f5efe0]'
          }`}
        >
          Sim
        </button>
        <button
          type="button"
          aria-pressed={!value}
          onClick={() => onChange(false)}
          className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
            !value ? 'bg-[#161616] text-[#f5dc8e]' : 'text-[#c8bfa8] hover:text-[#f5efe0]'
          }`}
        >
          Não
        </button>
      </div>
    </div>
  );
}

export function MembersView({
  couples,
  events,
  attendance,
  leadership,
  loyaltyRanking,
  canAccessCare = true,
  initialCareCoupleId,
  onClearInitialCareCouple,
  onSaveCouple,
  onUpdateCoupleCare,
  onToggleCoupleActive,
  onRemoveCouple,
}: MembersViewProps) {
  const [form, setForm] = useState<CoupleFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [careCoupleId, setCareCoupleId] = useState<string | null>(initialCareCoupleId ?? null);

  useEffect(() => {
    if (initialCareCoupleId) {
      setCareCoupleId(initialCareCoupleId);
      onClearInitialCareCouple?.();
    }
  }, [initialCareCoupleId, onClearInitialCareCouple]);

  const pointsByCouple = useMemo(
    () => new Map(loyaltyRanking.map((item) => [item.coupleId, item])),
    [loyaltyRanking]
  );

  const insightsByCouple = useMemo(() => {
    const list = computeCoupleAttendanceInsights(couples, events, attendance);
    return new Map(list.map((item) => [item.coupleId, item]));
  }, [couples, events, attendance]);

  const peopleCounts = useMemo(() => countMembersAndFamily(couples), [couples]);

  const pendingCareTotal = useMemo(
    () =>
      couples.reduce(
        (acc, c) =>
          acc +
          (c.careProfile?.records.filter(
            (r) => r.status === 'pendente' || r.status === 'planejada'
          ).length ?? 0),
        0
      ),
    [couples]
  );

  const selectedCalendarBirthdaysCount = useMemo(() => {
    let count = 0;
    for (const c of couples) {
      if (c.spouse1?.birthDate && c.spouse1.showBirthdayInCalendar !== false) count++;
      if (c.spouse2?.birthDate && c.spouse2.showBirthdayInCalendar !== false) count++;
      if (c.weddingDate && c.showWeddingInCalendar !== false) count++;
      for (const fm of c.familyMembers ?? []) {
        if (fm.birthDate && fm.showBirthdayInCalendar) count++;
      }
    }
    return count;
  }, [couples]);

  const previewCoupleName = buildCoupleDisplayName(form.spouse1Name, form.spouse2Name);
  const previewReportName = getCoupleFirstNames({
    names: previewCoupleName,
    spouse1: form.spouse1Name.trim() ? { name: form.spouse1Name.trim() } : undefined,
    spouse2: form.spouse2Name.trim() ? { name: form.spouse2Name.trim() } : undefined,
  });
  const previewReportDates = [
    form.spouse1BirthDate && form.spouse1ShowBirthday
      ? formatBirthDateBr(form.spouse1BirthDate)
      : '',
    form.spouse2BirthDate && form.spouse2ShowBirthday
      ? formatBirthDateBr(form.spouse2BirthDate)
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const filteredCouples = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return couples;
    return couples.filter((c) => {
      const hay = [
        c.names,
        c.spouse1?.name,
        c.spouse1?.phone,
        c.spouse2?.name,
        c.spouse2?.phone,
        c.phone,
        c.address,
        c.notes,
        ...(c.familyMembers ?? []).map((fm) => `${fm.name} ${fm.relationship}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [couples, search]);

  const handleAddFamilyRow = () => {
    setForm((prev) => ({
      ...prev,
      familyMembers: [
        ...prev.familyMembers,
        {
          id: `fam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: '',
          relationship: 'Filho(a)',
          birthDate: '',
          birthMode: 'full',
          showBirthdayInCalendar: true,
        },
      ],
    }));
  };

  const handleUpdateFamilyRow = (
    rowId: string,
    patch: Partial<FamilyDraftRow>
  ) => {
    setForm((prev) => ({
      ...prev,
      familyMembers: prev.familyMembers.map((row) =>
        row.id === rowId ? { ...row, ...patch } : row
      ),
    }));
    if (error) setError('');
  };

  const handleRemoveFamilyRow = (rowId: string) => {
    setForm((prev) => ({
      ...prev,
      familyMembers: prev.familyMembers.filter((row) => row.id !== rowId),
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const s1Name = form.spouse1Name.trim();
    const s2Name = form.spouse2Name.trim();

    if (s1Name.length < 2) {
      setError('Informe o nome completo do 1º membro (esposo/esposa).');
      return;
    }

    const s1BirthRaw = form.spouse1BirthDate.trim();
    const s2BirthRaw = form.spouse2BirthDate.trim();
    const weddingRaw = form.weddingDate.trim();
    const joinedRaw = form.joinedDate.trim();

    if (s1BirthRaw && !parseFlexibleBirthDate(s1BirthRaw)) {
      setError('Informe uma data de nascimento válida (DD/MM ou DD/MM/AAAA) para o 1º membro.');
      return;
    }
    if (s2Name && s2BirthRaw && !parseFlexibleBirthDate(s2BirthRaw)) {
      setError('Informe uma data de nascimento válida (DD/MM ou DD/MM/AAAA) para o 2º membro.');
      return;
    }
    if (weddingRaw && !parseFlexibleBirthDate(weddingRaw)) {
      setError('Informe uma data de casamento válida (DD/MM ou DD/MM/AAAA) ou deixe em branco.');
      return;
    }
    if (joinedRaw && !parseFlexibleBirthDate(joinedRaw)) {
      setError('Informe uma data de entrada no grupo válida (DD/MM ou DD/MM/AAAA) ou deixe em branco.');
      return;
    }

    const cleanedFamily: FamilyMemberInfo[] = [];
    for (let i = 0; i < form.familyMembers.length; i++) {
      const fm = form.familyMembers[i];
      const fmName = fm.name.trim();
      const fmBirth = fm.birthDate.trim();
      if (!fmName && !fmBirth) continue;
      if (fmName.length < 2) {
        setError(`Informe o nome do filho/familiar #${i + 1}.`);
        return;
      }
      if (fmBirth && !parseFlexibleBirthDate(fmBirth)) {
        setError(
          `Informe uma data de nascimento válida (DD/MM ou DD/MM/AAAA) para ${fmName}.`
        );
        return;
      }
      cleanedFamily.push({
        id: fm.id,
        name: fmName,
        relationship: fm.relationship.trim() || 'Filho(a)',
        birthDate: fmBirth ? formatFullBirthDateBr(fmBirth) : undefined,
        showBirthdayInCalendar: fm.showBirthdayInCalendar,
      });
    }

    const displayName = buildCoupleDisplayName(s1Name, s2Name);
    const primaryPhone = form.spouse1Phone.trim() || form.spouse2Phone.trim() || undefined;
    const existing = editingId ? couples.find((c) => c.id === editingId) : undefined;

    onSaveCouple(
      {
        names: displayName,
        spouse1: {
          name: s1Name,
          birthDate: s1BirthRaw ? formatFullBirthDateBr(s1BirthRaw) : undefined,
          phone: form.spouse1Phone.trim() || undefined,
          showBirthdayInCalendar: form.spouse1ShowBirthday,
        },
        ...(s2Name
          ? {
              spouse2: {
                name: s2Name,
                birthDate: s2BirthRaw ? formatFullBirthDateBr(s2BirthRaw) : undefined,
                phone: form.spouse2Phone.trim() || undefined,
                showBirthdayInCalendar: form.spouse2ShowBirthday,
              },
            }
          : {}),
        address: form.address.trim() || undefined,
        phone: primaryPhone,
        weddingDate: weddingRaw ? formatFullBirthDateBr(weddingRaw) : undefined,
        showWeddingInCalendar: form.showWeddingInCalendar,
        joinedDate: joinedRaw ? formatFullBirthDateBr(joinedRaw) : undefined,
        familyMembers: cleanedFamily,
        notes: form.notes.trim() || undefined,
        careProfile: existing?.careProfile,
        sinceYear: existing?.sinceYear ?? 2027,
        active: existing ? existing.active : true,
      },
      editingId
    );

    setForm(EMPTY_FORM);
    setEditingId(null);
    setError('');
  };

  const handleStartEdit = (couple: GroupCouple) => {
    setEditingId(couple.id);
    setForm(coupleToFormState(couple));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
  };

  const activeCareCouple = careCoupleId
    ? couples.find((c) => c.id === careCoupleId) ?? null
    : null;

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pb-16 pt-2 sm:px-6">
      {/* KPI Summary Bar */}
      <section
        aria-label="Resumo centralizado dos membros e famílias"
        className="grid grid-cols-2 divide-y divide-[#382b12] rounded-[14px] border border-[#4a3a14] bg-black/90 sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Casais cadastrados</p>
          <p className="font-serif-display mt-1 text-3xl font-bold text-[#f5dc8e] tabular-nums">
            {peopleCounts.couplesCount}
          </p>
          <p className="mt-0.5 text-xs text-[#c8bfa8] tabular-nums">
            {peopleCounts.activeCouplesCount} ativos em presença
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Membros e familiares</p>
          <p className="font-serif-display mt-1 text-3xl font-bold text-[#ffc069] tabular-nums">
            {peopleCounts.totalPeopleCount}
          </p>
          <p className="mt-0.5 text-xs text-[#c8bfa8] tabular-nums">
            {peopleCounts.spousesCount} cônjuges · {peopleCounts.familyMembersCount} filhos/fam.
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Datas no calendário</p>
          <p className="font-serif-display mt-1 text-3xl font-bold text-[#72e0a1] tabular-nums">
            {selectedCalendarBirthdaysCount}
          </p>
          <p className="mt-0.5 text-xs text-[#c8bfa8]">
            Aniversários exibidos por opção
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#c8bfa8]">Acompanhamentos</p>
          <p className="font-serif-display mt-1 text-3xl font-bold text-[#f5efe0] tabular-nums">
            {pendingCareTotal}
          </p>
          <p className="mt-0.5 text-xs text-[#c8bfa8]">
            Visitas e contatos pendentes
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Centralized Couple & Family Registration Form */}
        <section
          aria-labelledby="member-form-title"
          className="rounded-[14px] border border-[#8f6f22]/80 bg-black p-5 sm:p-6 lg:col-span-5 lg:self-start"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2
                id="member-form-title"
                className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
              >
                {editingId ? 'Editar ficha do casal' : 'Cadastro único do casal'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#c8bfa8]">
                Fonte única de dados para calendário, presença, aniversariantes e cuidado pastoral.
                Escolha individualmente quais aniversários aparecem no calendário.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                aria-label="Cancelar edição"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3a14] text-[#c8bfa8] hover:text-[#f5dc8e]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {previewCoupleName && (
            <div className="mt-4 space-y-1.5 rounded-lg border border-[#4a3a14] bg-black/70 px-3.5 py-2.5">
              <div>
                <p className="text-[11px] text-[#c8bfa8]">Ficha completa (acesso da liderança):</p>
                <p className="font-serif-display text-base font-semibold text-[#f5efe0]">
                  {previewCoupleName}
                </p>
              </div>
              <div className="border-t border-[#382b12] pt-1.5">
                <p className="text-[11px] text-[#c8bfa8]">
                  Exibição nos relatórios e calendário:
                </p>
                <p className="text-sm font-semibold text-[#f5dc8e] tabular-nums">
                  {previewReportName}
                  {previewReportDates ? ` · ${previewReportDates}` : ''}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {/* Spouse 1 */}
            <fieldset className="space-y-3 rounded-xl border border-[#4a3a14]/80 bg-black/40 p-3.5">
              <legend className="px-1.5 text-xs font-semibold text-[#d9b24c]">
                1º Membro (Esposo / Esposa)
              </legend>

              <div>
                <label
                  htmlFor="member-spouse1-name"
                  className="mb-1 block text-xs font-medium text-[#f5efe0]"
                >
                  Nome completo *
                </label>
                <input
                  id="member-spouse1-name"
                  type="text"
                  value={form.spouse1Name}
                  onChange={(e) => {
                    setForm({ ...form, spouse1Name: e.target.value });
                    if (error) setError('');
                  }}
                  placeholder="Ex: Adenilson de Lima Luna"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="member-spouse1-birth"
                      className="text-xs font-medium text-[#c8bfa8]"
                    >
                      Data de nascimento
                    </label>
                    <div
                      role="group"
                      aria-label="Formato da data de nascimento do 1º membro"
                      className="inline-flex rounded-md border border-[#4a3a14] bg-black p-0.5"
                    >
                      <button
                        type="button"
                        aria-pressed={form.spouse1BirthMode === 'day-month'}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            spouse1BirthMode: 'day-month',
                            spouse1BirthDate: formatBirthDateByMode(
                              prev.spouse1BirthDate,
                              'day-month'
                            ),
                          }));
                          if (error) setError('');
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          form.spouse1BirthMode === 'day-month'
                            ? 'bg-[#d9b24c] text-black'
                            : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                        }`}
                      >
                        Dia e mês
                      </button>
                      <button
                        type="button"
                        aria-pressed={form.spouse1BirthMode === 'full'}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            spouse1BirthMode: 'full',
                            spouse1BirthDate: formatBirthDateByMode(
                              prev.spouse1BirthDate,
                              'full'
                            ),
                          }));
                          if (error) setError('');
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          form.spouse1BirthMode === 'full'
                            ? 'bg-[#d9b24c] text-black'
                            : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                        }`}
                      >
                        Dia, mês e ano
                      </button>
                    </div>
                  </div>
                  <input
                    id="member-spouse1-birth"
                    type="text"
                    inputMode="numeric"
                    maxLength={form.spouse1BirthMode === 'day-month' ? 5 : 10}
                    placeholder={form.spouse1BirthMode === 'day-month' ? 'DD/MM' : 'DD/MM/AAAA'}
                    value={form.spouse1BirthDate}
                    onChange={(e) => {
                      setForm({
                        ...form,
                        spouse1BirthDate: formatBirthDateByMode(
                          e.target.value,
                          form.spouse1BirthMode
                        ),
                      });
                      if (error) setError('');
                    }}
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <CalendarVisibilityToggle
                  label="Exibir aniversário do 1º membro no calendário"
                  value={form.spouse1ShowBirthday}
                  onChange={(val) => setForm({ ...form, spouse1ShowBirthday: val })}
                />

                <div>
                  <label
                    htmlFor="member-spouse1-phone"
                    className="mb-1 block text-xs font-medium text-[#c8bfa8]"
                  >
                    Telefone / WhatsApp
                  </label>
                  <input
                    id="member-spouse1-phone"
                    type="tel"
                    value={form.spouse1Phone}
                    onChange={(e) => setForm({ ...form, spouse1Phone: e.target.value })}
                    placeholder="(00) 90000-0000"
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* Spouse 2 */}
            <fieldset className="space-y-3 rounded-xl border border-[#4a3a14]/80 bg-black/40 p-3.5">
              <legend className="px-1.5 text-xs font-semibold text-[#d9b24c]">
                2º Membro (Cônjuge)
              </legend>

              <div>
                <label
                  htmlFor="member-spouse2-name"
                  className="mb-1 block text-xs font-medium text-[#f5efe0]"
                >
                  Nome completo
                </label>
                <input
                  id="member-spouse2-name"
                  type="text"
                  value={form.spouse2Name}
                  onChange={(e) => setForm({ ...form, spouse2Name: e.target.value })}
                  placeholder="Ex: Nauara Sousa de Lima"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="member-spouse2-birth"
                      className="text-xs font-medium text-[#c8bfa8]"
                    >
                      Data de nascimento
                    </label>
                    <div
                      role="group"
                      aria-label="Formato da data de nascimento do 2º membro"
                      className="inline-flex rounded-md border border-[#4a3a14] bg-black p-0.5"
                    >
                      <button
                        type="button"
                        aria-pressed={form.spouse2BirthMode === 'day-month'}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            spouse2BirthMode: 'day-month',
                            spouse2BirthDate: formatBirthDateByMode(
                              prev.spouse2BirthDate,
                              'day-month'
                            ),
                          }));
                          if (error) setError('');
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          form.spouse2BirthMode === 'day-month'
                            ? 'bg-[#d9b24c] text-black'
                            : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                        }`}
                      >
                        Dia e mês
                      </button>
                      <button
                        type="button"
                        aria-pressed={form.spouse2BirthMode === 'full'}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            spouse2BirthMode: 'full',
                            spouse2BirthDate: formatBirthDateByMode(
                              prev.spouse2BirthDate,
                              'full'
                            ),
                          }));
                          if (error) setError('');
                        }}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          form.spouse2BirthMode === 'full'
                            ? 'bg-[#d9b24c] text-black'
                            : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                        }`}
                      >
                        Dia, mês e ano
                      </button>
                    </div>
                  </div>
                  <input
                    id="member-spouse2-birth"
                    type="text"
                    inputMode="numeric"
                    maxLength={form.spouse2BirthMode === 'day-month' ? 5 : 10}
                    placeholder={form.spouse2BirthMode === 'day-month' ? 'DD/MM' : 'DD/MM/AAAA'}
                    value={form.spouse2BirthDate}
                    onChange={(e) => {
                      setForm({
                        ...form,
                        spouse2BirthDate: formatBirthDateByMode(
                          e.target.value,
                          form.spouse2BirthMode
                        ),
                      });
                      if (error) setError('');
                    }}
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>

                <CalendarVisibilityToggle
                  label="Exibir aniversário do 2º membro no calendário"
                  value={form.spouse2ShowBirthday}
                  onChange={(val) => setForm({ ...form, spouse2ShowBirthday: val })}
                />

                <div>
                  <label
                    htmlFor="member-spouse2-phone"
                    className="mb-1 block text-xs font-medium text-[#c8bfa8]"
                  >
                    Telefone / WhatsApp
                  </label>
                  <input
                    id="member-spouse2-phone"
                    type="tel"
                    value={form.spouse2Phone}
                    onChange={(e) => setForm({ ...form, spouse2Phone: e.target.value })}
                    placeholder="(00) 90000-0000"
                    className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                  />
                </div>
              </div>
            </fieldset>

            {/* Shared Couple Details */}
            <fieldset className="space-y-3 rounded-xl border border-[#4a3a14]/80 bg-black/40 p-3.5">
              <legend className="px-1.5 text-xs font-semibold text-[#d9b24c]">
                Dados do Casal
              </legend>

              <div>
                <label
                  htmlFor="member-address"
                  className="mb-1 block text-xs font-medium text-[#f5efe0]"
                >
                  Endereço do casal
                </label>
                <input
                  id="member-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Rua, número, bairro, complemento"
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="member-wedding-date"
                    className="text-xs font-medium text-[#c8bfa8]"
                  >
                    Data de casamento
                  </label>
                  <div
                    role="group"
                    aria-label="Formato da data de casamento"
                    className="inline-flex rounded-md border border-[#4a3a14] bg-black p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={form.weddingDateMode === 'day-month'}
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          weddingDateMode: 'day-month',
                          weddingDate: formatBirthDateByMode(prev.weddingDate, 'day-month'),
                        }));
                        if (error) setError('');
                      }}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        form.weddingDateMode === 'day-month'
                          ? 'bg-[#d9b24c] text-black'
                          : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                      }`}
                    >
                      Dia e mês
                    </button>
                    <button
                      type="button"
                      aria-pressed={form.weddingDateMode === 'full'}
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          weddingDateMode: 'full',
                          weddingDate: formatBirthDateByMode(prev.weddingDate, 'full'),
                        }));
                        if (error) setError('');
                      }}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        form.weddingDateMode === 'full'
                          ? 'bg-[#d9b24c] text-black'
                          : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                      }`}
                    >
                      Dia, mês e ano
                    </button>
                  </div>
                </div>
                <input
                  id="member-wedding-date"
                  type="text"
                  inputMode="numeric"
                  maxLength={form.weddingDateMode === 'day-month' ? 5 : 10}
                  placeholder={form.weddingDateMode === 'day-month' ? 'DD/MM' : 'DD/MM/AAAA'}
                  value={form.weddingDate}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      weddingDate: formatBirthDateByMode(e.target.value, form.weddingDateMode),
                    });
                    if (error) setError('');
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                />

                <CalendarVisibilityToggle
                  label="Exibir aniversário de casamento no calendário"
                  value={form.showWeddingInCalendar}
                  onChange={(val) => setForm({ ...form, showWeddingInCalendar: val })}
                />
              </div>

              <div>
                <label
                  htmlFor="member-joined-date"
                  className="mb-1 block text-xs font-medium text-[#c8bfa8]"
                >
                  Data de entrada no grupo (opcional)
                </label>
                <input
                  id="member-joined-date"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="DD/MM/AAAA ou DD/MM"
                  value={form.joinedDate}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      joinedDate: formatBirthDateByMode(e.target.value, 'full'),
                    });
                    if (error) setError('');
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-sm text-[#f5efe0] placeholder:text-[#a69d88] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="member-notes"
                  className="mb-1 block text-xs font-medium text-[#c8bfa8]"
                >
                  Observações importantes
                </label>
                <textarea
                  id="member-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Ex: Restrições alimentares, disponibilidade, preferências do lar..."
                  className="w-full rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                />
              </div>
            </fieldset>

            {/* Children & Family Members */}
            <fieldset className="space-y-3 rounded-xl border border-[#4a3a14]/80 bg-black/40 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <legend className="px-1.5 text-xs font-semibold text-[#d9b24c]">
                  Filhos e Familiares ({form.familyMembers.length})
                </legend>
                <button
                  type="button"
                  onClick={handleAddFamilyRow}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#d9b24c]/70 bg-black px-2.5 py-1 text-[11px] font-medium text-[#f5dc8e] transition-colors hover:bg-[#d9b24c] hover:text-black"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Adicionar filho/familiar</span>
                </button>
              </div>

              {form.familyMembers.length === 0 ? (
                <p className="text-[11px] text-[#a69d88]">
                  Adicione quantos filhos ou familiares desejar na ficha deste casal.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {form.familyMembers.map((fm, idx) => (
                    <div
                      key={fm.id}
                      className="space-y-2 rounded-lg border border-[#3a2d10] bg-black p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#f5dc8e]">
                          Familiar #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFamilyRow(fm.id)}
                          aria-label={`Remover familiar ${fm.name || idx + 1}`}
                          className="text-[#a69d88] hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`fam-name-${fm.id}`}
                            className="mb-1 block text-[11px] text-[#c8bfa8]"
                          >
                            Nome
                          </label>
                          <input
                            id={`fam-name-${fm.id}`}
                            type="text"
                            value={fm.name}
                            onChange={(e) =>
                              handleUpdateFamilyRow(fm.id, { name: e.target.value })
                            }
                            placeholder="Nome do filho/familiar"
                            className="h-8 w-full rounded-md border border-[#4a3a14] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`fam-rel-${fm.id}`}
                            className="mb-1 block text-[11px] text-[#c8bfa8]"
                          >
                            Parentesco
                          </label>
                          <select
                            id={`fam-rel-${fm.id}`}
                            value={fm.relationship}
                            onChange={(e) =>
                              handleUpdateFamilyRow(fm.id, { relationship: e.target.value })
                            }
                            className="h-8 w-full rounded-md border border-[#4a3a14] bg-black px-2 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                          >
                            {RELATIONSHIP_OPTIONS.map((rel) => (
                              <option key={rel} value={rel}>
                                {rel}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                          <label
                            htmlFor={`fam-birth-${fm.id}`}
                            className="text-[11px] text-[#c8bfa8]"
                          >
                            Nascimento
                          </label>
                          <div
                            role="group"
                            aria-label={`Formato da data de nascimento do familiar ${idx + 1}`}
                            className="inline-flex rounded border border-[#4a3a14] bg-black p-0.5"
                          >
                            <button
                              type="button"
                              aria-pressed={fm.birthMode === 'day-month'}
                              onClick={() =>
                                handleUpdateFamilyRow(fm.id, {
                                  birthMode: 'day-month',
                                  birthDate: formatBirthDateByMode(fm.birthDate, 'day-month'),
                                })
                              }
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                fm.birthMode === 'day-month'
                                  ? 'bg-[#d9b24c] text-black'
                                  : 'text-[#c8bfa8]'
                              }`}
                            >
                              Dia e mês
                            </button>
                            <button
                              type="button"
                              aria-pressed={fm.birthMode === 'full'}
                              onClick={() =>
                                handleUpdateFamilyRow(fm.id, {
                                  birthMode: 'full',
                                  birthDate: formatBirthDateByMode(fm.birthDate, 'full'),
                                })
                              }
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                fm.birthMode === 'full'
                                  ? 'bg-[#d9b24c] text-black'
                                  : 'text-[#c8bfa8]'
                              }`}
                            >
                              Dia, mês e ano
                            </button>
                          </div>
                        </div>
                        <input
                          id={`fam-birth-${fm.id}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={fm.birthMode === 'day-month' ? 5 : 10}
                          placeholder={fm.birthMode === 'day-month' ? 'DD/MM' : 'DD/MM/AAAA'}
                          value={fm.birthDate}
                          onChange={(e) =>
                            handleUpdateFamilyRow(fm.id, {
                              birthDate: formatBirthDateByMode(e.target.value, fm.birthMode),
                            })
                          }
                          className="h-8 w-full rounded-md border border-[#4a3a14] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                        />
                      </div>

                      <CalendarVisibilityToggle
                        label={`Exibir aniversário do familiar ${idx + 1} no calendário`}
                        value={fm.showBirthdayInCalendar}
                        onChange={(val) =>
                          handleUpdateFamilyRow(fm.id, { showBirthdayInCalendar: val })
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </fieldset>

            {error && (
              <p role="alert" className="text-xs text-[#ffc069]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-[#f2d98c]"
              >
                {editingId ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Salvar ficha do casal</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>Adicionar casal</span>
                  </>
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex min-h-[42px] items-center justify-center whitespace-nowrap rounded-lg border border-[#4a3a14] px-4 py-2 text-xs font-medium text-[#c8bfa8] hover:text-[#f5efe0]"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Right: Centralized Couple Directory & Pastoral Care Entry */}
        <section
          aria-labelledby="member-directory-title"
          className="rounded-[14px] border border-[#4a3a14] bg-black p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-col gap-3 border-b border-[#4a3a14] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="member-directory-title"
                className="font-serif-display text-2xl font-bold text-[#f5dc8e]"
              >
                Fichas dos casais
              </h2>
              <p className="mt-0.5 text-xs text-[#c8bfa8]">
                Alterações refletem automaticamente em presença, calendário e aniversariantes.
              </p>
            </div>

            <div className="relative sm:w-64">
              <label htmlFor="members-search" className="sr-only">
                Buscar membro por nome, familiar, telefone ou endereço
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#c8bfa8]"
                aria-hidden="true"
              />
              <input
                id="members-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar casal, filho, telefone..."
                className="min-h-[38px] w-full rounded-lg border border-[#4a3a14] bg-black py-1.5 pl-9 pr-3 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
          </div>

          {filteredCouples.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="mx-auto h-7 w-7 text-[#8f6f22]" aria-hidden="true" />
              <p className="mt-2 text-sm text-[#f5efe0]">Nenhum casal encontrado.</p>
              <p className="mt-1 text-xs text-[#c8bfa8]">
                Use o formulário ao lado para cadastrar o primeiro casal do grupo.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3" data-testid="members-couple-list">
              {filteredCouples.map((couple) => {
                const loyalty = pointsByCouple.get(couple.id);
                const insight = insightsByCouple.get(couple.id);
                const isEditingThis = editingId === couple.id;
                const careCount = couple.careProfile?.records.length ?? 0;
                const pendingCount =
                  couple.careProfile?.records.filter(
                    (r) => r.status === 'pendente' || r.status === 'planejada'
                  ).length ?? 0;

                return (
                  <li
                    key={couple.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isEditingThis
                        ? 'border-[#d9b24c] bg-black'
                        : couple.active
                          ? 'border-[#4a3a14]/85 bg-black/50'
                          : 'border-[#4a3a14]/50 bg-black/25 opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-serif-display text-xl font-bold leading-snug ${
                            couple.active ? 'text-[#f5dc8e]' : 'text-[#a69d88] line-through'
                          }`}
                        >
                          {couple.names}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#c8bfa8] tabular-nums">
                          {loyalty && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#ffc069]">
                              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{loyalty.totalPoints} pts</span>
                            </span>
                          )}
                          {insight && insight.completedMeetings > 0 && (
                            <span className="text-[#cfc6b0]">
                              Freq.: {insight.attendanceRatePct}%
                            </span>
                          )}
                          {couple.careProfile && (
                            <span className="text-[#d9b24c]">
                              {INTEGRATION_LEVEL_LABELS[couple.careProfile.integrationLevel]}
                            </span>
                          )}
                          {insight?.needsOutreach && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#ffc069]">
                              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{insight.outreachReason}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {canAccessCare && (
                          <button
                            type="button"
                            onClick={() => setCareCoupleId(couple.id)}
                            className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                              pendingCount > 0 || insight?.needsOutreach
                                ? 'border-[#d9b24c] bg-black text-[#f5dc8e] hover:bg-[#d9b24c] hover:text-black'
                                : 'border-[#4a3a14] text-[#f5efe0] hover:border-[#d9b24c] hover:text-[#f5dc8e]'
                            }`}
                          >
                            <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              Acompanhamento{careCount > 0 ? ` (${careCount})` : ''}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleStartEdit(couple)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#4a3a14] px-2.5 py-1 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleCoupleActive(couple.id)}
                          className="inline-flex min-h-[32px] items-center rounded-md border border-[#4a3a14] px-2.5 py-1 text-xs font-medium text-[#c8bfa8] transition-colors hover:border-[#8f6f22] hover:text-[#f5efe0]"
                        >
                          {couple.active ? 'Inativar' : 'Reativar'}
                        </button>

                        {confirmRemoveId === couple.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveCouple(couple.id);
                              setConfirmRemoveId(null);
                            }}
                            className="inline-flex min-h-[32px] items-center rounded-md bg-[#ff9a1f] px-2.5 py-1 text-xs font-semibold text-black"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Remover ${couple.names}`}
                            onClick={() => setConfirmRemoveId(couple.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-[#c8bfa8] hover:bg-[#0d0d0d] hover:text-[#ffc069]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Full Individual Details (Spouses, Children/Family, Address, Dates, Notes) */}
                    {(couple.spouse1 ||
                      couple.spouse2 ||
                      (couple.familyMembers && couple.familyMembers.length > 0) ||
                      couple.address ||
                      couple.phone ||
                      couple.weddingDate ||
                      couple.joinedDate ||
                      couple.notes) && (
                      <div className="mt-3 space-y-2 border-t border-[#4a3a14]/60 pt-3 text-xs text-[#cfc6b0]">
                        {couple.spouse1 && (
                          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                            <span className="font-medium text-[#f5efe0]">
                              {couple.spouse1.name}
                            </span>
                            {couple.spouse1.birthDate && (
                              <span className="inline-flex items-center gap-1 text-[#c8bfa8] tabular-nums">
                                <Cake className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                                <span>{formatFullBirthDateBr(couple.spouse1.birthDate)}</span>
                                {couple.spouse1.showBirthdayInCalendar !== false ? (
                                  <span
                                    title="Exibido no calendário"
                                    className="inline-flex items-center gap-0.5 text-[10px] text-[#72e0a1]"
                                  >
                                    <CalendarCheck className="h-3 w-3" aria-hidden="true" />
                                    <span>No calendário</span>
                                  </span>
                                ) : (
                                  <span
                                    title="Oculto no calendário"
                                    className="inline-flex items-center gap-0.5 text-[10px] text-[#a69d88]"
                                  >
                                    <CalendarOff className="h-3 w-3" aria-hidden="true" />
                                    <span>Oculto</span>
                                  </span>
                                )}
                              </span>
                            )}
                            {couple.spouse1.phone && (
                              <span className="inline-flex items-center gap-1 text-[#c8bfa8] tabular-nums">
                                <Phone className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                                <span>{couple.spouse1.phone}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {couple.spouse2 && (
                          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                            <span className="font-medium text-[#f5efe0]">
                              {couple.spouse2.name}
                            </span>
                            {couple.spouse2.birthDate && (
                              <span className="inline-flex items-center gap-1 text-[#c8bfa8] tabular-nums">
                                <Cake className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                                <span>{formatFullBirthDateBr(couple.spouse2.birthDate)}</span>
                                {couple.spouse2.showBirthdayInCalendar !== false ? (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-[#72e0a1]">
                                    <CalendarCheck className="h-3 w-3" aria-hidden="true" />
                                    <span>No calendário</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] text-[#a69d88]">
                                    <CalendarOff className="h-3 w-3" aria-hidden="true" />
                                    <span>Oculto</span>
                                  </span>
                                )}
                              </span>
                            )}
                            {couple.spouse2.phone && (
                              <span className="inline-flex items-center gap-1 text-[#c8bfa8] tabular-nums">
                                <Phone className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                                <span>{couple.spouse2.phone}</span>
                              </span>
                            )}
                          </div>
                        )}

                        {couple.familyMembers && couple.familyMembers.length > 0 && (
                          <div className="space-y-1 rounded-lg border border-[#2c220d] bg-black px-3 py-2">
                            <p className="text-[11px] font-medium text-[#d9b24c]">
                              Filhos e familiares:
                            </p>
                            {couple.familyMembers.map((fm) => (
                              <div
                                key={fm.id}
                                className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]"
                              >
                                <span className="font-medium text-[#f5efe0]">{fm.name}</span>
                                <span className="text-[#a69d88]">({fm.relationship})</span>
                                {fm.birthDate && (
                                  <span className="text-[#c8bfa8] tabular-nums">
                                    {formatFullBirthDateBr(fm.birthDate)}
                                  </span>
                                )}
                                <span
                                  className={
                                    fm.showBirthdayInCalendar
                                      ? 'text-[10px] text-[#72e0a1]'
                                      : 'text-[10px] text-[#a69d88]'
                                  }
                                >
                                  {fm.showBirthdayInCalendar ? '· No calendário' : '· Oculto'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {!couple.spouse1 && couple.phone && (
                          <p className="inline-flex items-center gap-1.5 text-[#c8bfa8] tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-[#72e0a1]" aria-hidden="true" />
                            <span>{couple.phone}</span>
                          </p>
                        )}

                        {couple.address && (
                          <p className="flex items-start gap-1.5 text-[#c8bfa8]">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d9b24c]" aria-hidden="true" />
                            <span>{couple.address}</span>
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#c8bfa8] tabular-nums">
                          {couple.weddingDate && (
                            <span className="inline-flex items-center gap-1.5">
                              <Heart className="h-3.5 w-3.5 text-[#ffc069]" aria-hidden="true" />
                              <span>
                                Casamento: {formatFullBirthDateBr(couple.weddingDate)}
                              </span>
                              <span
                                className={
                                  couple.showWeddingInCalendar !== false
                                    ? 'text-[10px] text-[#72e0a1]'
                                    : 'text-[10px] text-[#a69d88]'
                                }
                              >
                                {couple.showWeddingInCalendar !== false
                                  ? '· No calendário'
                                  : '· Oculto'}
                              </span>
                            </span>
                          )}
                          {couple.joinedDate && (
                            <span>Entrada no GP: {formatFullBirthDateBr(couple.joinedDate)}</span>
                          )}
                        </div>

                        {couple.notes && (
                          <p className="text-[11px] italic text-[#c8bfa8]">
                            Obs.: {couple.notes}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Private Pastoral Care Drawer */}
      {activeCareCouple && canAccessCare && (
        <CoupleCareDrawer
          couple={activeCareCouple}
          insight={insightsByCouple.get(activeCareCouple.id)}
          leadership={leadership}
          canEdit={canAccessCare}
          onSaveCareProfile={onUpdateCoupleCare}
          onClose={() => setCareCoupleId(null)}
        />
      )}
    </div>
  );
}
