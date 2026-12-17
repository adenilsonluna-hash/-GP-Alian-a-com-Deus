import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cake,
  CalendarCheck,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Heart,
  MapPin,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  FamilyMemberInfo,
  GroupCouple,
} from '../types/calendar';
import {
  buildCoupleDisplayName,
  formatBirthDateByMode,
  formatFullBirthDateBr,
  parseFlexibleBirthDate,
} from '../utils/loyaltyMath';
import {
  REGISTRATION_CODE_MAX_DIGITS,
  getCoupleSpouseCodes,
  getDisplayRegistrationCode,
  getNextSpouseRegistrationCodes,
  sanitizeNumericCodeInput,
  sortCouplesByRegistrationCode,
  splitCoupleSpouseNames,
  validateRegistrationCode,
} from '../utils/memberCode';
import {
  computeCoupleAttendanceInsights,
  countMembersAndFamily,
} from '../utils/pastoralMath';
import { TabDashboardSummary } from './TabDashboardSummary';

interface MembersViewProps {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  onSaveCouple: (couple: Omit<GroupCouple, 'id'>, editingId: string | null) => void;
  onToggleCoupleActive: (coupleId: string) => void;
  onRemoveCouple: (coupleId: string) => void;
}

interface FamilyDraftRow {
  id: string;
  name: string;
  relationship: string;
  birthDate: string;
  showBirthdayInCalendar: boolean;
}

interface CoupleFormState {
  spouse1Code: string;
  spouse1Name: string;
  spouse1BirthDate: string;
  spouse1Phone: string;
  spouse1ShowBirthday: boolean;
  spouse2Code: string;
  spouse2Name: string;
  spouse2BirthDate: string;
  spouse2Phone: string;
  spouse2ShowBirthday: boolean;
  address: string;
  weddingDate: string;
  showWeddingInCalendar: boolean;
  joinedDate: string;
  notes: string;
  familyMembers: FamilyDraftRow[];
}

type StatusFilter = 'all' | 'active' | 'inactive';

const RELATIONSHIP_OPTIONS = [
  'Filho(a)',
  'Neto(a)',
  'Mãe',
  'Pai',
  'Sogro(a)',
  'Irmão(ã)',
  'Familiar',
];

function createEmptyForm(nextCodes: [string, string]): CoupleFormState {
  return {
    spouse1Code: nextCodes[0],
    spouse1Name: '',
    spouse1BirthDate: '',
    spouse1Phone: '',
    spouse1ShowBirthday: true,
    spouse2Code: nextCodes[1],
    spouse2Name: '',
    spouse2BirthDate: '',
    spouse2Phone: '',
    spouse2ShowBirthday: true,
    address: '',
    weddingDate: '',
    showWeddingInCalendar: true,
    joinedDate: '',
    notes: '',
    familyMembers: [],
  };
}

function coupleToFormState(
  couple: GroupCouple,
  fallbackCodes: [string, string]
): CoupleFormState {
  const familyDrafts: FamilyDraftRow[] = (couple.familyMembers ?? []).map((fm) => ({
    id: fm.id,
    name: fm.name,
    relationship: fm.relationship || 'Filho(a)',
    birthDate: formatFullBirthDateBr(fm.birthDate),
    showBirthdayInCalendar: fm.showBirthdayInCalendar,
  }));

  const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(couple);
  const resolvedS1Code = spouse1Code || fallbackCodes[0];
  const resolvedS2Code = spouse2Code || fallbackCodes[1];

  if (couple.spouse1 || couple.spouse2) {
    return {
      spouse1Code: resolvedS1Code,
      spouse1Name: couple.spouse1?.name ?? '',
      spouse1BirthDate: formatFullBirthDateBr(couple.spouse1?.birthDate),
      spouse1Phone: couple.spouse1?.phone ?? couple.phone ?? '',
      spouse1ShowBirthday: couple.spouse1?.showBirthdayInCalendar !== false,
      spouse2Code: resolvedS2Code,
      spouse2Name: couple.spouse2?.name ?? '',
      spouse2BirthDate: formatFullBirthDateBr(couple.spouse2?.birthDate),
      spouse2Phone: couple.spouse2?.phone ?? '',
      spouse2ShowBirthday: couple.spouse2?.showBirthdayInCalendar !== false,
      address: couple.address ?? '',
      weddingDate: formatFullBirthDateBr(couple.weddingDate),
      showWeddingInCalendar: couple.showWeddingInCalendar !== false,
      joinedDate: formatFullBirthDateBr(couple.joinedDate),
      notes: couple.notes ?? '',
      familyMembers: familyDrafts,
    };
  }

  const split = splitCoupleSpouseNames(couple.names);
  return {
    spouse1Code: resolvedS1Code,
    spouse1Name: split.spouse1Name || couple.names,
    spouse1BirthDate: '',
    spouse1Phone: couple.phone ?? '',
    spouse1ShowBirthday: true,
    spouse2Code: resolvedS2Code,
    spouse2Name: split.spouse2Name,
    spouse2BirthDate: '',
    spouse2Phone: '',
    spouse2ShowBirthday: true,
    address: couple.address ?? '',
    weddingDate: formatFullBirthDateBr(couple.weddingDate),
    showWeddingInCalendar: couple.showWeddingInCalendar !== false,
    joinedDate: formatFullBirthDateBr(couple.joinedDate),
    notes: couple.notes ?? '',
    familyMembers: familyDrafts,
  };
}

function CalendarToggleIcon({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={value}
      title={
        value
          ? 'Aniversário visível no calendário (clique para ocultar)'
          : 'Oculto no calendário (clique para exibir)'
      }
      onClick={() => onChange(!value)}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#d9b24c] ${
        value
          ? 'border-[#1e7f46]/80 bg-black text-[#72e0a1] hover:border-[#72e0a1]'
          : 'border-[#3a2d10] bg-black text-[#7c7361] hover:border-[#8f6f22] hover:text-[#c8bfa8]'
      }`}
    >
      {value ? (
        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
      ) : (
        <CalendarOff className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

export function MembersView({
  couples,
  events,
  attendance,
  onSaveCouple,
  onToggleCoupleActive,
  onRemoveCouple,
}: MembersViewProps) {
  const nextAutoCodes = useMemo(() => getNextSpouseRegistrationCodes(couples), [couples]);
  const [form, setForm] = useState<CoupleFormState>(() => createEmptyForm(nextAutoCodes));
  const [spouse1CodeEdited, setSpouse1CodeEdited] = useState(false);
  const [spouse2CodeEdited, setSpouse2CodeEdited] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showExtras, setShowExtras] = useState(false);
  const [isFormCollapsed, setIsFormCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedCoupleId, setExpandedCoupleId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const spouse1InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId) return;
    setForm((prev) => {
      const nextS1 = spouse1CodeEdited ? prev.spouse1Code : nextAutoCodes[0];
      const nextS2 = spouse2CodeEdited ? prev.spouse2Code : nextAutoCodes[1];
      if (prev.spouse1Code === nextS1 && prev.spouse2Code === nextS2) return prev;
      return { ...prev, spouse1Code: nextS1, spouse2Code: nextS2 };
    });
  }, [editingId, spouse1CodeEdited, spouse2CodeEdited, nextAutoCodes]);

  const spouse1CodeCheck = useMemo(
    () =>
      validateRegistrationCode(
        form.spouse1Code,
        couples,
        editingId,
        'spouse1',
        form.spouse2Name.trim() ? form.spouse2Code : undefined
      ),
    [form.spouse1Code, form.spouse2Code, form.spouse2Name, couples, editingId]
  );

  const spouse2CodeCheck = useMemo(
    () =>
      form.spouse2Name.trim()
        ? validateRegistrationCode(
            form.spouse2Code,
            couples,
            editingId,
            'spouse2',
            form.spouse1Code
          )
        : null,
    [form.spouse2Code, form.spouse2Name, form.spouse1Code, couples, editingId]
  );

  const insightsByCouple = useMemo(() => {
    const list = computeCoupleAttendanceInsights(couples, events, attendance);
    return new Map(list.map((item) => [item.coupleId, item]));
  }, [couples, events, attendance]);

  const peopleCounts = useMemo(() => countMembersAndFamily(couples), [couples]);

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

  const couplesWithPhoneCount = useMemo(
    () =>
      couples.filter((c) => Boolean(c.phone || c.spouse1?.phone || c.spouse2?.phone)).length,
    [couples]
  );

  const activeCouplesPct =
    peopleCounts.couplesCount > 0
      ? Math.round((peopleCounts.activeCouplesCount / peopleCounts.couplesCount) * 100)
      : 0;

  const filteredCouples = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortCouplesByRegistrationCode(
      couples.filter((c) => {
        if (statusFilter === 'active' && !c.active) return false;
        if (statusFilter === 'inactive' && c.active) return false;
        if (!q) return true;
        const { spouse1Code, spouse2Code } = getCoupleSpouseCodes(c);
        const hay = [
          c.registrationCode,
          spouse1Code,
          spouse2Code,
          c.names,
          c.spouse1?.name,
          c.spouse1?.birthDate,
          c.spouse1?.phone,
          c.spouse2?.name,
          c.spouse2?.birthDate,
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
      })
    );
  }, [couples, search, statusFilter]);

  const extrasSummaryCount = useMemo(() => {
    let count = 0;
    if (form.address.trim()) count++;
    if (form.weddingDate.trim()) count++;
    if (form.joinedDate.trim()) count++;
    if (form.notes.trim()) count++;
    count += form.familyMembers.length;
    return count;
  }, [form.address, form.weddingDate, form.joinedDate, form.notes, form.familyMembers.length]);

  const handleAddFamilyRow = () => {
    setShowExtras(true);
    setForm((prev) => ({
      ...prev,
      familyMembers: [
        ...prev.familyMembers,
        {
          id: `fam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: '',
          relationship: 'Filho(a)',
          birthDate: '',
          showBirthdayInCalendar: true,
        },
      ],
    }));
  };

  const handleUpdateFamilyRow = (rowId: string, patch: Partial<FamilyDraftRow>) => {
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
      setError('Informe o nome completo do 1º membro (esposo ou esposa).');
      spouse1InputRef.current?.focus();
      return;
    }

    const rawS1Code = form.spouse1Code.trim() || nextAutoCodes[0];
    const s1CodeCheck = validateRegistrationCode(
      rawS1Code,
      couples,
      editingId,
      'spouse1',
      s2Name ? form.spouse2Code : undefined
    );
    if (!s1CodeCheck.valid) {
      setError(s1CodeCheck.error ?? 'Informe o código numérico do 1º membro (ex.: 001).');
      return;
    }

    let finalS2Code = '';
    if (s2Name) {
      const rawS2Code = form.spouse2Code.trim() || nextAutoCodes[1];
      const s2CodeCheck = validateRegistrationCode(
        rawS2Code,
        couples,
        editingId,
        'spouse2',
        s1CodeCheck.formatted
      );
      if (!s2CodeCheck.valid) {
        setError(s2CodeCheck.error ?? 'Informe o código numérico do 2º membro (ex.: 002).');
        return;
      }
      finalS2Code = s2CodeCheck.formatted;
    }

    const s1BirthRaw = form.spouse1BirthDate.trim();
    const s2BirthRaw = form.spouse2BirthDate.trim();
    const weddingRaw = form.weddingDate.trim();
    const joinedRaw = form.joinedDate.trim();

    if (s1BirthRaw && !parseFlexibleBirthDate(s1BirthRaw)) {
      setError('Data de nascimento inválida para o 1º membro (use DD/MM ou DD/MM/AAAA).');
      return;
    }
    if (s2Name && s2BirthRaw && !parseFlexibleBirthDate(s2BirthRaw)) {
      setError('Data de nascimento inválida para o 2º membro (use DD/MM ou DD/MM/AAAA).');
      return;
    }
    if (weddingRaw && !parseFlexibleBirthDate(weddingRaw)) {
      setError('Data de casamento inválida (use DD/MM ou DD/MM/AAAA).');
      return;
    }
    if (joinedRaw && !parseFlexibleBirthDate(joinedRaw)) {
      setError('Data de entrada no grupo inválida (use DD/MM ou DD/MM/AAAA).');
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
        setError(`Data de nascimento inválida para ${fmName} (use DD/MM ou DD/MM/AAAA).`);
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

    const payload: Omit<GroupCouple, 'id'> = {
      registrationCode: s1CodeCheck.formatted,
      names: displayName,
      spouse1: {
        registrationCode: s1CodeCheck.formatted,
        name: s1Name,
        birthDate: s1BirthRaw ? formatFullBirthDateBr(s1BirthRaw) : undefined,
        phone: form.spouse1Phone.trim() || undefined,
        showBirthdayInCalendar: form.spouse1ShowBirthday,
      },
      ...(s2Name
        ? {
            spouse2: {
              registrationCode: finalS2Code,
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
      sinceYear: existing?.sinceYear ?? 2027,
      active: existing ? existing.active : true,
    };

    onSaveCouple(payload, editingId);

    const previewCouples = editingId
      ? couples.map((c) => (c.id === editingId ? { ...payload, id: editingId } : c))
      : [...couples, { ...payload, id: 'preview-new' }];

    setSpouse1CodeEdited(false);
    setSpouse2CodeEdited(false);
    setForm(createEmptyForm(getNextSpouseRegistrationCodes(previewCouples)));
    setEditingId(null);
    setShowExtras(false);
    setError('');
  };

  const handleStartEdit = (couple: GroupCouple) => {
    const nextState = coupleToFormState(couple, nextAutoCodes);
    setEditingId(couple.id);
    setSpouse1CodeEdited(true);
    setSpouse2CodeEdited(true);
    setForm(nextState);
    setIsFormCollapsed(false);
    setShowExtras(
      Boolean(
        nextState.address ||
          nextState.weddingDate ||
          nextState.joinedDate ||
          nextState.notes ||
          nextState.familyMembers.length > 0
      )
    );
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => spouse1InputRef.current?.focus(), 120);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setSpouse1CodeEdited(false);
    setSpouse2CodeEdited(false);
    setForm(createEmptyForm(nextAutoCodes));
    setShowExtras(false);
    setError('');
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6">
      {/* Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo do cadastro de membros"
        testId="members-dashboard-summary"
        headerLeft={
          <span className="tabular-nums">
            <strong className="font-semibold text-[#f5dc8e]">Resumo de Membros</strong>
            <span aria-hidden="true"> · </span>
            <span>
              Próximos códigos individuais: #{nextAutoCodes[0]} e #{nextAutoCodes[1]}
            </span>
          </span>
        }
        headerRight={
          <button
            type="button"
            onClick={() => {
              if (isFormCollapsed) {
                setIsFormCollapsed(false);
                setTimeout(() => spouse1InputRef.current?.focus(), 80);
              } else {
                setIsFormCollapsed(true);
              }
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#4a3a14] bg-black px-3 py-1.5 text-xs font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c] hover:text-[#fff6dc] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#d9b24c]"
          >
            {isFormCollapsed ? (
              <>
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Novo casal</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recolher cadastro</span>
              </>
            )}
          </button>
        }
        items={[
          {
            id: 'active-couples',
            label: 'Casais ativos',
            value: peopleCounts.activeCouplesCount,
            suffix:
              peopleCounts.couplesCount !== peopleCounts.activeCouplesCount
                ? `/ ${peopleCounts.couplesCount}`
                : undefined,
            subtext:
              peopleCounts.couplesCount === peopleCounts.activeCouplesCount
                ? 'Todos ativos na chamada'
                : `${peopleCounts.couplesCount - peopleCounts.activeCouplesCount} inativo(s)`,
            tone: 'gold',
            testId: 'members-metric-couples',
          },
          {
            id: 'total-people',
            label: 'Total de pessoas',
            value: peopleCounts.totalPeopleCount,
            subtext: `${peopleCounts.spousesCount} cônjuges com código${
              peopleCounts.familyMembersCount > 0
                ? ` · ${peopleCounts.familyMembersCount} familiares`
                : ''
            }`,
            tone: 'neutral',
            testId: 'members-metric-people',
          },
          {
            id: 'calendar-dates',
            label: 'Datas no calendário',
            value: selectedCalendarBirthdaysCount,
            subtext: 'Aniversários e casamentos',
            tone: 'emerald',
            testId: 'members-metric-dates',
          },
          {
            id: 'with-phone',
            label: 'Com WhatsApp',
            value: couplesWithPhoneCount,
            suffix: `/ ${peopleCounts.couplesCount}`,
            subtext: 'Contatos prontos para avisos',
            tone: 'amber',
            testId: 'members-metric-phones',
          },
        ]}
        progress={{
          label: 'Casais ativos no cadastro',
          valueText: `${peopleCounts.activeCouplesCount} de ${peopleCounts.couplesCount} (${activeCouplesPct}%)`,
          percent: activeCouplesPct,
        }}
      />

      {/* Top Quick-Registration Bar (Individual Codes per Spouse) */}
      {!isFormCollapsed && (
        <section
          aria-labelledby="member-form-title"
          className={`rounded-[14px] border bg-black p-4 transition-colors sm:p-5 ${
            editingId ? 'border-[#d9b24c]' : 'border-[#4a3a14]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2
                id="member-form-title"
                className="font-serif-display text-xl font-bold text-[#f5dc8e]"
              >
                {editingId ? 'Editando casal' : 'Cadastro rápido de casal'}
              </h2>
              <span className="text-xs text-[#a69d88]">
                {editingId
                  ? `Atualizando ficha de ${buildCoupleDisplayName(form.spouse1Name, form.spouse2Name) || 'casal'}`
                  : 'Código numérico individual para cada cônjuge · familiares sem código'}
              </span>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#c8bfa8] transition-colors hover:text-[#f5dc8e]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancelar edição</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            {/* Compact Stacked-Linked Spouse Inputs (1º Membro + 2º Membro) */}
            <div className="divide-y divide-[#241c0b] rounded-xl border border-[#2f2510] bg-[#040404]">
              {/* Spouse 1 Row */}
              <div className="p-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="member-spouse1-code"
                      className="mb-1 block text-[11px] font-medium text-[#d9b24c]"
                    >
                      Cód. 1º Membro
                    </label>
                    <input
                      id="member-spouse1-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={REGISTRATION_CODE_MAX_DIGITS}
                      value={form.spouse1Code}
                      onChange={(e) => {
                        const digits = sanitizeNumericCodeInput(e.target.value);
                        setSpouse1CodeEdited(true);
                        setForm((prev) => ({ ...prev, spouse1Code: digits }));
                        if (error) setError('');
                      }}
                      placeholder={nextAutoCodes[0]}
                      aria-label="Código numérico individual do 1º membro"
                      title="Código numérico individual do 1º membro (ex.: 001)"
                      className="h-9 w-full rounded-lg border border-[#5a4518] bg-black px-2.5 text-center font-mono text-xs font-bold tracking-wider text-[#f5dc8e] tabular-nums placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="member-spouse1-name"
                      className="mb-1 block text-[11px] font-medium text-[#d9b24c]"
                    >
                      1º Membro — Esposo(a) *
                    </label>
                    <input
                      ref={spouse1InputRef}
                      id="member-spouse1-name"
                      type="text"
                      value={form.spouse1Name}
                      onChange={(e) => {
                        setForm({ ...form, spouse1Name: e.target.value });
                        if (error) setError('');
                      }}
                      placeholder="Ex: Adenilson de Lima"
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-3 text-sm text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-spouse1-birth"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Nascimento
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="member-spouse1-birth"
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="DD/MM/AAAA"
                        value={form.spouse1BirthDate}
                        onChange={(e) => {
                          setForm({
                            ...form,
                            spouse1BirthDate: formatBirthDateByMode(e.target.value, 'full'),
                          });
                          if (error) setError('');
                        }}
                        className="h-9 w-full min-w-0 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                      />
                      <CalendarToggleIcon
                        label="Exibir aniversário do 1º membro no calendário"
                        value={form.spouse1ShowBirthday}
                        onChange={(val) => setForm({ ...form, spouse1ShowBirthday: val })}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-spouse1-phone"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      WhatsApp
                    </label>
                    <input
                      id="member-spouse1-phone"
                      type="tel"
                      value={form.spouse1Phone}
                      onChange={(e) => setForm({ ...form, spouse1Phone: e.target.value })}
                      placeholder="(00) 90000-0000"
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                </div>
                {spouse1CodeCheck.duplicateCoupleName && (
                  <p className="mt-1.5 text-[11px] text-[#ffc069]">
                    Código {spouse1CodeCheck.formatted} já está em uso por{' '}
                    {spouse1CodeCheck.duplicateCoupleName}.
                  </p>
                )}
              </div>

              {/* Spouse 2 Row */}
              <div className="p-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="member-spouse2-code"
                      className="mb-1 block text-[11px] font-medium text-[#d9b24c]"
                    >
                      Cód. 2º Membro
                    </label>
                    <input
                      id="member-spouse2-code"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={REGISTRATION_CODE_MAX_DIGITS}
                      value={form.spouse2Code}
                      onChange={(e) => {
                        const digits = sanitizeNumericCodeInput(e.target.value);
                        setSpouse2CodeEdited(true);
                        setForm((prev) => ({ ...prev, spouse2Code: digits }));
                        if (error) setError('');
                      }}
                      placeholder={nextAutoCodes[1]}
                      aria-label="Código numérico individual do 2º membro"
                      title="Código numérico individual do 2º membro (ex.: 002)"
                      className="h-9 w-full rounded-lg border border-[#5a4518] bg-black px-2.5 text-center font-mono text-xs font-bold tracking-wider text-[#f5dc8e] tabular-nums placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="member-spouse2-name"
                      className="mb-1 block text-[11px] font-medium text-[#d9b24c]"
                    >
                      2º Membro — Cônjuge (vinculado)
                    </label>
                    <input
                      id="member-spouse2-name"
                      type="text"
                      value={form.spouse2Name}
                      onChange={(e) => setForm({ ...form, spouse2Name: e.target.value })}
                      placeholder="Ex: Nauara Sousa"
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-3 text-sm text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-spouse2-birth"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Nascimento
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="member-spouse2-birth"
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="DD/MM/AAAA"
                        value={form.spouse2BirthDate}
                        onChange={(e) => {
                          setForm({
                            ...form,
                            spouse2BirthDate: formatBirthDateByMode(e.target.value, 'full'),
                          });
                          if (error) setError('');
                        }}
                        className="h-9 w-full min-w-0 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                      />
                      <CalendarToggleIcon
                        label="Exibir aniversário do 2º membro no calendário"
                        value={form.spouse2ShowBirthday}
                        onChange={(val) => setForm({ ...form, spouse2ShowBirthday: val })}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-spouse2-phone"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      WhatsApp
                    </label>
                    <input
                      id="member-spouse2-phone"
                      type="tel"
                      value={form.spouse2Phone}
                      onChange={(e) => setForm({ ...form, spouse2Phone: e.target.value })}
                      placeholder="(00) 90000-0000"
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                </div>
                {spouse2CodeCheck?.duplicateCoupleName && (
                  <p className="mt-1.5 text-[11px] text-[#ffc069]">
                    Código {spouse2CodeCheck.formatted} já está em uso por{' '}
                    {spouse2CodeCheck.duplicateCoupleName}.
                  </p>
                )}
              </div>
            </div>

            {/* Expandable Extra Details (Address, Wedding, Joined Date, Notes, Children/Family — NO codes for family) */}
            {showExtras && (
              <div className="space-y-3 border-t border-[#2c220d] pt-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor="member-address"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Endereço do casal
                    </label>
                    <input
                      id="member-address"
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Rua, número, bairro"
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-wedding-date"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Casamento
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="member-wedding-date"
                        type="text"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="DD/MM/AAAA"
                        value={form.weddingDate}
                        onChange={(e) => {
                          setForm({
                            ...form,
                            weddingDate: formatBirthDateByMode(e.target.value, 'full'),
                          });
                          if (error) setError('');
                        }}
                        className="h-9 w-full min-w-0 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                      />
                      <CalendarToggleIcon
                        label="Exibir aniversário de casamento no calendário"
                        value={form.showWeddingInCalendar}
                        onChange={(val) => setForm({ ...form, showWeddingInCalendar: val })}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="member-joined-date"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Entrada no GP
                    </label>
                    <input
                      id="member-joined-date"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="DD/MM/AAAA"
                      value={form.joinedDate}
                      onChange={(e) => {
                        setForm({
                          ...form,
                          joinedDate: formatBirthDateByMode(e.target.value, 'full'),
                        });
                        if (error) setError('');
                      }}
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-notes"
                      className="mb-1 block text-[11px] font-medium text-[#c8bfa8]"
                    >
                      Observações
                    </label>
                    <input
                      id="member-notes"
                      type="text"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Restrições, preferências..."
                      className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Compact Children / Family Rows (explicitly no registration code) */}
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-medium text-[#d9b24c]">
                        Filhos e familiares ({form.familyMembers.length})
                      </span>
                      <span className="text-[#8a816e]">· Não precisam de código</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddFamilyRow}
                      className="inline-flex items-center gap-1 rounded-md border border-[#4a3a14] px-2.5 py-1 text-[11px] font-medium text-[#f5dc8e] transition-colors hover:border-[#d9b24c] hover:text-[#fff6dc]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Adicionar familiar</span>
                    </button>
                  </div>

                  {form.familyMembers.length > 0 && (
                    <div className="space-y-2">
                      {form.familyMembers.map((fm, idx) => (
                        <div
                          key={fm.id}
                          className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-5">
                            <input
                              aria-label={`Nome do familiar ${idx + 1}`}
                              type="text"
                              value={fm.name}
                              onChange={(e) =>
                                handleUpdateFamilyRow(fm.id, { name: e.target.value })
                              }
                              placeholder="Nome do filho/familiar"
                              className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-3 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <select
                              aria-label={`Parentesco do familiar ${idx + 1}`}
                              value={fm.relationship}
                              onChange={(e) =>
                                handleUpdateFamilyRow(fm.id, { relationship: e.target.value })
                              }
                              className="h-9 w-full rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] focus:border-[#d9b24c] focus:outline-none"
                            >
                              {RELATIONSHIP_OPTIONS.map((rel) => (
                                <option key={rel} value={rel}>
                                  {rel}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-1.5 sm:col-span-4">
                            <input
                              aria-label={`Nascimento do familiar ${idx + 1}`}
                              type="text"
                              inputMode="numeric"
                              maxLength={10}
                              placeholder="DD/MM/AAAA"
                              value={fm.birthDate}
                              onChange={(e) =>
                                handleUpdateFamilyRow(fm.id, {
                                  birthDate: formatBirthDateByMode(e.target.value, 'full'),
                                })
                              }
                              className="h-9 w-full min-w-0 rounded-lg border border-[#3f3112] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#7c7361] tabular-nums focus:border-[#d9b24c] focus:outline-none"
                            />
                            <CalendarToggleIcon
                              label={`Exibir aniversário do familiar ${idx + 1} no calendário`}
                              value={fm.showBirthdayInCalendar}
                              onChange={(val) =>
                                handleUpdateFamilyRow(fm.id, { showBirthdayInCalendar: val })
                              }
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveFamilyRow(fm.id)}
                              aria-label={`Remover familiar ${fm.name || idx + 1}`}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2f2510] text-[#a69d88] transition-colors hover:border-[#ff9a1f]/60 hover:text-[#ffc069]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-[#ffc069]">
                {error}
              </p>
            )}

            {/* Form Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2c220d] pt-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-expanded={showExtras}
                  onClick={() => setShowExtras((prev) => !prev)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3a2d10] bg-black px-3 py-1.5 text-xs font-medium text-[#cfc6b0] transition-colors hover:border-[#8f6f22] hover:text-[#f5dc8e]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {showExtras
                      ? 'Ocultar dados extras'
                      : 'Mais dados (endereço, casamento, filhos)'}
                  </span>
                  {extrasSummaryCount > 0 && (
                    <span className="text-[#d9b24c] tabular-nums">({extrasSummaryCount})</span>
                  )}
                </button>

                <span className="hidden text-[11px] text-[#8a816e] md:inline">
                  Datas aceitam <strong className="font-medium text-[#c8bfa8]">DD/MM</strong> ou{' '}
                  <strong className="font-medium text-[#c8bfa8]">DD/MM/AAAA</strong> · Ícone de
                  calendário define exibição
                </span>
              </div>

              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-lg border border-[#4a3a14] px-3.5 py-2 text-xs font-medium text-[#c8bfa8] transition-colors hover:text-[#f5efe0]"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#d9b24c] px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5dc8e]"
                >
                  {editingId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Salvar alterações</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Adicionar casal</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Full-Width Linked Couple Directory (Individually Coded Spouses Stacked & Linked) */}
      <section
        aria-labelledby="member-directory-title"
        className="overflow-hidden rounded-[14px] border border-[#4a3a14] bg-black"
      >
        {/* Directory Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#382b12] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              id="member-directory-title"
              className="font-serif-display text-xl font-bold text-[#f5dc8e]"
            >
              Relação de casais
            </h2>

            <div
              role="group"
              aria-label="Filtrar casais por situação"
              className="inline-flex items-center rounded-lg border border-[#3a2d10] bg-black p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'active', label: 'Ativos' },
                  { id: 'inactive', label: 'Inativos' },
                ] as { id: StatusFilter; label: string }[]
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#d9b24c] text-black'
                        : 'text-[#c8bfa8] hover:text-[#f5efe0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <label htmlFor="members-search" className="sr-only">
                Buscar código, membro, familiar, telefone ou endereço
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#a69d88]"
                aria-hidden="true"
              />
              <input
                id="members-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, nome, filho ou WhatsApp..."
                className="h-9 w-full rounded-lg border border-[#3f3112] bg-black py-1.5 pl-8 pr-3 text-xs text-[#f5efe0] placeholder:text-[#7c7361] focus:border-[#d9b24c] focus:outline-none"
              />
            </div>
            {filteredCouples.length > 0 && (
              <button
                type="button"
                data-testid="members-export-csv"
                onClick={() => {
                  const escapeCsv = (val: string) =>
                    `"${String(val ?? '').replace(/"/g, '""')}"`;
                  const header = [
                    'Cód. 1º Membro',
                    '1º Membro',
                    'Nascimento 1º',
                    'WhatsApp 1º',
                    'Cód. 2º Membro',
                    '2º Membro',
                    'Nascimento 2º',
                    'WhatsApp 2º',
                    'Casamento',
                    'Endereço',
                    'Situação',
                    'Familiares (sem código)',
                  ];
                  const rows = filteredCouples.map((c, rowIdx) => {
                    const fallback = splitCoupleSpouseNames(c.names);
                    const { spouse1Code: r1, spouse2Code: r2 } = getCoupleSpouseCodes(c);
                    const s1Name = c.spouse1?.name?.trim() || fallback.spouse1Name || c.names;
                    const s2Name =
                      c.spouse2?.name?.trim() || (!c.spouse1 ? fallback.spouse2Name : '');
                    const s1Code = getDisplayRegistrationCode(r1, rowIdx * 2 + 1);
                    const s2Code = s2Name ? getDisplayRegistrationCode(r2, rowIdx * 2 + 2) : '';
                    const fam = (c.familyMembers ?? [])
                      .map((f) => `${f.name} (${f.relationship})`)
                      .join(', ');
                    return [
                      s1Code,
                      s1Name,
                      c.spouse1?.birthDate ? formatFullBirthDateBr(c.spouse1.birthDate) : '',
                      c.spouse1?.phone ?? c.phone ?? '',
                      s2Code,
                      s2Name,
                      c.spouse2?.birthDate ? formatFullBirthDateBr(c.spouse2.birthDate) : '',
                      c.spouse2?.phone ?? '',
                      c.weddingDate ? formatFullBirthDateBr(c.weddingDate) : '',
                      c.address ?? '',
                      c.active ? 'Ativo' : 'Inativo',
                      fam,
                    ]
                      .map(escapeCsv)
                      .join(';');
                  });
                  const csv = '\uFEFF' + [header.map(escapeCsv).join(';'), ...rows].join('\r\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'membros-gp-alianca.csv';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#3f3112] bg-black px-3 text-xs font-medium text-[#cfc6b0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
              >
                <Download className="h-3.5 w-3.5 text-[#d9b24c]" aria-hidden="true" />
                <span>Exportar CSV</span>
              </button>
            )}
            <span className="hidden whitespace-nowrap text-xs text-[#a69d88] tabular-nums md:inline">
              {filteredCouples.length} {filteredCouples.length === 1 ? 'casal' : 'casais'}
            </span>
          </div>
        </div>

        {/* Column Header Row (Desktop) */}
        {filteredCouples.length > 0 && (
          <div
            aria-hidden="true"
            className="hidden grid-cols-12 items-center gap-3 border-b border-[#2c220d] bg-[#050505] px-5 py-2 text-[11px] font-medium text-[#a69d88] lg:grid"
          >
            <div className="grid grid-cols-9 items-center gap-3 lg:col-span-9">
              <div className="col-span-5">Cód. · Membros do casal</div>
              <div className="col-span-2">Nascimento</div>
              <div className="col-span-2">WhatsApp</div>
            </div>
            <div className="lg:col-span-1">Frequência</div>
            <div className="text-right lg:col-span-2">Ações</div>
          </div>
        )}

        {/* Linked Couple Rows List */}
        {filteredCouples.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-7 w-7 text-[#8f6f22]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#f5efe0]">Nenhum casal encontrado.</p>
            <p className="mt-1 text-xs text-[#a69d88]">
              {search || statusFilter !== 'all'
                ? 'Tente limpar a busca ou mudar o filtro de situação.'
                : 'Use o cadastro acima para adicionar o primeiro casal do grupo.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#2c220d]" data-testid="members-couple-list">
            {filteredCouples.map((couple, idx) => {
              const insight = insightsByCouple.get(couple.id);
              const isEditingThis = editingId === couple.id;
              const isExpanded = expandedCoupleId === couple.id;

              const fallbackNames = splitCoupleSpouseNames(couple.names);
              const { spouse1Code: rawS1Code, spouse2Code: rawS2Code } =
                getCoupleSpouseCodes(couple);

              const spouse1Name = couple.spouse1?.name?.trim() || fallbackNames.spouse1Name || couple.names;
              const spouse2Name = couple.spouse2?.name?.trim() || (!couple.spouse1 ? fallbackNames.spouse2Name : '');

              const spouse1Code = getDisplayRegistrationCode(rawS1Code, idx * 2 + 1);
              const spouse2Code = spouse2Name
                ? getDisplayRegistrationCode(rawS2Code, idx * 2 + 2)
                : '';

              const spouse1Birth = couple.spouse1?.birthDate
                ? formatFullBirthDateBr(couple.spouse1.birthDate)
                : '';
              const spouse2Birth = couple.spouse2?.birthDate
                ? formatFullBirthDateBr(couple.spouse2.birthDate)
                : '';

              const spouse1Phone = couple.spouse1?.phone || couple.phone || '';
              const spouse2Phone = couple.spouse2?.phone || '';

              const familyCount = couple.familyMembers?.length ?? 0;
              const hasExtraDetails = Boolean(
                couple.address ||
                  couple.weddingDate ||
                  couple.joinedDate ||
                  couple.notes ||
                  familyCount > 0 ||
                  spouse1Birth ||
                  spouse2Birth
              );

              const coupleMetaParts: string[] = [];
              if (couple.weddingDate) {
                coupleMetaParts.push(`Casamento ${formatFullBirthDateBr(couple.weddingDate)}`);
              }
              if (familyCount > 0) {
                coupleMetaParts.push(
                  `+${familyCount} ${familyCount === 1 ? 'familiar' : 'familiares'}`
                );
              }
              if (couple.address) {
                coupleMetaParts.push(couple.address);
              }

              const memberLines = [
                {
                  key: 'spouse1',
                  code: spouse1Code,
                  name: spouse1Name,
                  birth: spouse1Birth,
                  phone: spouse1Phone,
                },
                ...(spouse2Name
                  ? [
                      {
                        key: 'spouse2',
                        code: spouse2Code,
                        name: spouse2Name,
                        birth: spouse2Birth,
                        phone: spouse2Phone,
                      },
                    ]
                  : []),
              ];

              return (
                <li
                  key={couple.id}
                  data-testid={`couple-row-${spouse1Code}`}
                  className={`transition-colors ${
                    isEditingThis
                      ? 'bg-[#0e0b04]'
                      : couple.active
                        ? 'hover:bg-[#070707]'
                        : 'opacity-65 hover:bg-[#070707]'
                  }`}
                >
                  {/* Linked Couple Block */}
                  <div className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:px-5 lg:grid-cols-12">
                    {/* Cols 1-3: Vertically Stacked Linked Spouses with Individual Code, Name, Birthday, WhatsApp */}
                    <div className="lg:col-span-9">
                      <div className="relative">
                        {/* Subtle gold architectural vertical link rail connecting Spouse 1 <-> Spouse 2 */}
                        {memberLines.length === 2 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-[24px] top-[34px] bottom-[34px] hidden w-px bg-[#6e551c] sm:block"
                          />
                        )}

                        <div className="space-y-2">
                          {memberLines.map((member, mIdx) => (
                            <div
                              key={member.key}
                              data-testid={`member-line-${member.code}`}
                              className={`grid grid-cols-1 items-center gap-y-1.5 gap-x-3 lg:grid-cols-9 ${
                                mIdx === 1
                                  ? 'border-t border-[#1e170a] pt-2 lg:border-t-[#1c1609]'
                                  : ''
                              }`}
                            >
                              {/* Individual Code + Member Name */}
                              <div className="flex min-w-0 items-center gap-2.5 lg:col-span-5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCoupleId((prev) =>
                                      prev === couple.id ? null : couple.id
                                    )
                                  }
                                  aria-expanded={isExpanded}
                                  aria-label={`Código ${member.code} — ${member.name} (${isExpanded ? 'ocultar' : 'ver'} detalhes do casal)`}
                                  className={`relative z-10 flex h-8 min-w-[48px] shrink-0 items-center justify-center rounded-lg border px-2 font-mono text-xs font-bold tracking-wider tabular-nums transition-colors ${
                                    isEditingThis
                                      ? 'border-[#d9b24c] bg-[#1a1406] text-[#f5dc8e]'
                                      : couple.active
                                        ? 'border-[#5a4518] bg-[#0a0a0a] text-[#f5dc8e] hover:border-[#d9b24c]'
                                        : 'border-[#2f2510] bg-black text-[#8a816e]'
                                  }`}
                                >
                                  {member.code}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCoupleId((prev) =>
                                      prev === couple.id ? null : couple.id
                                    )
                                  }
                                  className="group flex min-w-0 flex-1 items-center gap-1.5 text-left focus-visible:outline-none"
                                >
                                  <span
                                    className={`font-serif-display truncate text-[17px] font-bold leading-snug transition-colors ${
                                      couple.active
                                        ? 'text-[#f5dc8e] group-hover:text-[#fff2c2]'
                                        : 'text-[#9d9480] line-through'
                                    }`}
                                  >
                                    {member.name}
                                  </span>
                                </button>
                              </div>

                              {/* Individual Birthday + Individual WhatsApp (always visible for BOTH spouses) */}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[58px] text-xs tabular-nums lg:contents lg:pl-0">
                                <div className="flex items-center gap-1.5 text-[#cfc6b0] lg:col-span-2">
                                  <Cake
                                    className="h-3.5 w-3.5 shrink-0 text-[#d9b24c]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {member.birth || <span className="text-[#706757]">—</span>}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5 text-[#cfc6b0] lg:col-span-2">
                                  <Phone
                                    className="h-3.5 w-3.5 shrink-0 text-[#72e0a1]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {member.phone || <span className="text-[#706757]">—</span>}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Quiet Linked-Couple Meta Footer (wedding, family count, address, inactive) */}
                      {(coupleMetaParts.length > 0 || !couple.active) && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-[58px] text-[11px] text-[#9e9581] tabular-nums">
                          {coupleMetaParts.map((part, pIdx) => (
                            <span key={pIdx} className="inline-flex items-center gap-2">
                              {pIdx > 0 && <span aria-hidden="true">·</span>}
                              <span className="max-w-[260px] truncate">{part}</span>
                            </span>
                          ))}
                          {!couple.active && (
                            <span className="inline-flex items-center gap-2 text-[#ffc069]">
                              {coupleMetaParts.length > 0 && <span aria-hidden="true">·</span>}
                              <span>Inativo</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Col 4: Couple Attendance */}
                    <div className="flex items-center gap-2 pl-[58px] text-xs tabular-nums lg:col-span-1 lg:pl-0">
                      {insight && insight.completedMeetings > 0 ? (
                        <span className="font-semibold text-[#f5efe0]">
                          {insight.attendanceRatePct}%
                        </span>
                      ) : (
                        <span className="text-[#706757]">Sem registro</span>
                      )}
                    </div>

                    {/* Col 5: Quick Row Actions */}
                    <div className="flex flex-wrap items-center justify-start gap-1.5 pl-[58px] lg:col-span-2 lg:justify-end lg:pl-0">
                      {hasExtraDetails && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCoupleId((prev) =>
                              prev === couple.id ? null : couple.id
                            )
                          }
                          aria-expanded={isExpanded}
                          aria-label={`${isExpanded ? 'Ocultar' : 'Ver'} detalhes de ${couple.names}`}
                          title={isExpanded ? 'Ocultar detalhes' : 'Ver detalhes e familiares'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2f2510] text-[#a69d88] transition-colors hover:border-[#8f6f22] hover:text-[#f5dc8e]"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isExpanded ? 'rotate-180 text-[#d9b24c]' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleStartEdit(couple)}
                        aria-label={`Editar ${couple.names}`}
                        title="Editar ficha do casal"
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-[#3a2d10] px-2 text-xs font-medium text-[#f5efe0] transition-colors hover:border-[#d9b24c] hover:text-[#f5dc8e]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="lg:hidden">Editar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleCoupleActive(couple.id)}
                        aria-label={`${couple.active ? 'Inativar' : 'Reativar'} ${couple.names}`}
                        className="inline-flex h-8 items-center rounded-md border border-[#3a2d10] px-2 text-[11px] font-medium text-[#c8bfa8] transition-colors hover:border-[#8f6f22] hover:text-[#f5efe0]"
                      >
                        {couple.active ? 'Inativar' : 'Reativar'}
                      </button>

                      {confirmRemoveId === couple.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveCouple(couple.id);
                              setConfirmRemoveId(null);
                            }}
                            className="inline-flex h-8 items-center rounded-md bg-[#ff9a1f] px-2 text-[11px] font-semibold text-black"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            aria-label="Cancelar remoção"
                            onClick={() => setConfirmRemoveId(null)}
                            className="flex h-8 w-7 items-center justify-center rounded-md border border-[#3a2d10] text-[#a69d88] hover:text-[#f5efe0]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Remover ${couple.names}`}
                          title="Remover casal"
                          onClick={() => setConfirmRemoveId(couple.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9e9581] transition-colors hover:bg-[#121212] hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Inline Details Panel */}
                  {isExpanded && (
                    <div className="border-t border-[#251d0b] bg-[#050505] px-4 py-3.5 text-xs text-[#cfc6b0] sm:px-5 lg:pl-[78px]">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        {/* Spouses Detailed Info with Individual Codes */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold text-[#d9b24c]">
                            Cônjuges vinculados
                          </p>
                          <div className="space-y-0.5">
                            <p className="font-medium text-[#f5efe0] tabular-nums">
                              <span className="mr-1.5 font-mono text-[11px] text-[#d9b24c]">
                                #{spouse1Code}
                              </span>
                              {spouse1Name}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#a69d88] tabular-nums">
                              {spouse1Birth && (
                                <span>
                                  Nasc.: {spouse1Birth}
                                  {couple.spouse1?.showBirthdayInCalendar !== false
                                    ? ' · No calendário'
                                    : ' · Oculto'}
                                </span>
                              )}
                              {spouse1Phone && <span>{spouse1Phone}</span>}
                              {!spouse1Birth && !spouse1Phone && (
                                <span className="text-[#706757]">Sem dados adicionais</span>
                              )}
                            </div>
                          </div>

                          {spouse2Name && (
                            <div className="space-y-0.5 border-t border-[#1e170a] pt-1.5">
                              <p className="font-medium text-[#f5efe0] tabular-nums">
                                <span className="mr-1.5 font-mono text-[11px] text-[#d9b24c]">
                                  #{spouse2Code}
                                </span>
                                {spouse2Name}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#a69d88] tabular-nums">
                                {spouse2Birth && (
                                  <span>
                                    Nasc.: {spouse2Birth}
                                    {couple.spouse2?.showBirthdayInCalendar !== false
                                      ? ' · No calendário'
                                      : ' · Oculto'}
                                  </span>
                                )}
                                {spouse2Phone && <span>{spouse2Phone}</span>}
                                {!spouse2Birth && !spouse2Phone && (
                                  <span className="text-[#706757]">Sem dados adicionais</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Couple & Home Details */}
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#d9b24c]">Dados do lar</p>
                          {couple.address && (
                            <p className="flex items-start gap-1.5 text-[#cfc6b0]">
                              <MapPin
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d9b24c]"
                                aria-hidden="true"
                              />
                              <span>{couple.address}</span>
                            </p>
                          )}
                          {couple.weddingDate && (
                            <p className="flex items-center gap-1.5 text-[#cfc6b0] tabular-nums">
                              <Heart
                                className="h-3.5 w-3.5 shrink-0 text-[#ffc069]"
                                aria-hidden="true"
                              />
                              <span>
                                Casamento: {formatFullBirthDateBr(couple.weddingDate)}
                                {couple.showWeddingInCalendar !== false
                                  ? ' · No calendário'
                                  : ' · Oculto'}
                              </span>
                            </p>
                          )}
                          {couple.joinedDate && (
                            <p className="text-[#a69d88] tabular-nums">
                              Entrada no GP: {formatFullBirthDateBr(couple.joinedDate)}
                            </p>
                          )}
                          {couple.notes && (
                            <p className="italic text-[#a69d88]">Obs.: {couple.notes}</p>
                          )}
                          {!couple.address &&
                            !couple.weddingDate &&
                            !couple.joinedDate &&
                            !couple.notes && (
                              <p className="text-[#706757]">Sem informações adicionais.</p>
                            )}
                        </div>

                        {/* Family Members (no codes) */}
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#d9b24c]">
                            Filhos e familiares ({familyCount})
                          </p>
                          {familyCount === 0 ? (
                            <p className="text-[#706757]">Nenhum familiar cadastrado.</p>
                          ) : (
                            <ul className="space-y-1">
                              {(couple.familyMembers ?? []).map((fm) => (
                                <li
                                  key={fm.id}
                                  className="flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums"
                                >
                                  <span className="font-medium text-[#f5efe0]">{fm.name}</span>
                                  <span className="text-[#a69d88]">({fm.relationship})</span>
                                  {fm.birthDate && (
                                    <span className="text-[#cfc6b0]">
                                      {formatFullBirthDateBr(fm.birthDate)}
                                    </span>
                                  )}
                                  <span
                                    className={
                                      fm.showBirthdayInCalendar
                                        ? 'text-[#72e0a1]'
                                        : 'text-[#706757]'
                                    }
                                  >
                                    {fm.showBirthdayInCalendar ? '· No calendário' : '· Oculto'}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
