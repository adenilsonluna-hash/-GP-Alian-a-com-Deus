import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cake,
  CalendarCheck,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Heart,
  Link2,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Unlink,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceMap,
  CalendarEvent,
  CoupleGroupStatus,
  FamilyMemberInfo,
  GroupCouple,
  MemberAccessConfig,
  ViewMode,
} from '../types/calendar';
import {
  COUPLE_STATUS_LABELS,
  ENGAGEMENT_STATUS_LABELS,
  computeDetailedCoupleParticipation,
  getCoupleEffectiveStatus,
} from '../utils/guidePlannerMath';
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
  LinkMembersOptions,
  isCoupleEffectivelyActive,
  isCoupleRecordLinked,
} from '../utils/memberSync';
import { countMembersAndFamily } from '../utils/pastoralMath';
import { ConfirmRestoreModal } from './ConfirmRestoreModal';
import { InlineCouplePermissionsEditor } from './InlineCouplePermissionsEditor';
import { TabDashboardSummary } from './TabDashboardSummary';

export type MemberListFilter =
  | 'all'
  | 'ativo'
  | 'novo'
  | 'visitante'
  | 'afastado'
  | 'atencao'
  | 'individual';

interface MembersViewProps {
  couples: GroupCouple[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  onSaveCouple: (couple: Omit<GroupCouple, 'id'>, editingId: string | null) => void;
  onToggleCoupleActive: (coupleId: string) => void;
  onUpdateCoupleGroupStatus: (coupleId: string, nextStatus: CoupleGroupStatus) => void;
  onLinkMembersAsCouple: (
    primaryId: string,
    secondaryId: string,
    options?: LinkMembersOptions
  ) => void;
  onUnlinkCouple: (coupleId: string) => void;
  onRemoveCouple: (coupleId: string) => void;
  initialEditCoupleId?: string | null;
  onClearInitialEditCoupleId?: () => void;
  initialStatusFilter?: MemberListFilter | null;
  onClearInitialStatusFilter?: () => void;
  onNavigateTab?: (view: ViewMode) => void;
  onOpenCoupleInFrequency?: (coupleId: string) => void;
  isRealAdmin?: boolean;
  memberAccessConfig?: MemberAccessConfig;
  onUpdateMemberAccessConfig?: (next: MemberAccessConfig) => void;
  embedded?: boolean;
}

interface FamilyDraftRow {
  id: string;
  name: string;
  relationship: string;
  birthDate: string;
  showBirthdayInCalendar: boolean;
}

interface CoupleFormState {
  registrationMode: 'couple' | 'individual';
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
  groupStatus: CoupleGroupStatus;
  address: string;
  weddingDate: string;
  showWeddingInCalendar: boolean;
  joinedDate: string;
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

function createEmptyForm(
  nextCodes: [string, string],
  mode: 'couple' | 'individual' = 'couple'
): CoupleFormState {
  return {
    registrationMode: mode,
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
    groupStatus: 'ativo',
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
  const resolvedStatus = getCoupleEffectiveStatus(couple);
  const isLinked = isCoupleRecordLinked(couple);

  if (couple.spouse1 || couple.spouse2) {
    return {
      registrationMode: isLinked ? 'couple' : 'individual',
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
      groupStatus: resolvedStatus,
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
    registrationMode: split.spouse2Name ? 'couple' : 'individual',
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
    groupStatus: resolvedStatus,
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
          ? 'border-[#1e7f46]/80 bg-emerald-50 text-emerald-700 hover:border-emerald-600 dark:bg-black dark:text-[#72e0a1] dark:hover:border-[#72e0a1]'
          : 'border-[#d6c39a] bg-white text-[#8c7b5c] hover:border-[#8f6f22] hover:text-[#4e380d] dark:border-[#3a2d10] dark:bg-black dark:text-[#7c7361] dark:hover:border-[#8f6f22] dark:hover:text-[#c8bfa8]'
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
  onUpdateCoupleGroupStatus,
  onLinkMembersAsCouple,
  onUnlinkCouple,
  onRemoveCouple,
  initialEditCoupleId,
  onClearInitialEditCoupleId,
  initialStatusFilter,
  onClearInitialStatusFilter,
  onNavigateTab,
  onOpenCoupleInFrequency,
  isRealAdmin = false,
  memberAccessConfig,
  onUpdateMemberAccessConfig,
  embedded = false,
}: MembersViewProps) {
  const nextAutoCodes = useMemo(() => getNextSpouseRegistrationCodes(couples), [couples]);
  const [form, setForm] = useState<CoupleFormState>(() => createEmptyForm(nextAutoCodes));
  const [spouse1CodeEdited, setSpouse1CodeEdited] = useState(false);
  const [spouse2CodeEdited, setSpouse2CodeEdited] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showExtras, setShowExtras] = useState(false);
  const [isFormCollapsed, setIsFormCollapsed] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MemberListFilter>('all');
  const [expandedCoupleId, setExpandedCoupleId] = useState<string | null>(null);
  const [permissionsCoupleId, setPermissionsCoupleId] = useState<string | null>(null);
  const [recentCreatedCode, setRecentCreatedCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmUnlinkCouple, setConfirmUnlinkCouple] = useState<GroupCouple | null>(null);

  // Link two existing individual members into a couple
  const [linkPanelOpen, setLinkPanelOpen] = useState(false);
  const [linkPrimaryId, setLinkPrimaryId] = useState('');
  const [linkSecondaryId, setLinkSecondaryId] = useState('');
  const [linkWeddingDate, setLinkWeddingDate] = useState('');
  const [linkJoinedDate, setLinkJoinedDate] = useState('');
  const [linkStatus, setLinkStatus] = useState<CoupleGroupStatus>('ativo');
  const [linkError, setLinkError] = useState('');

  const spouse1InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      onClearInitialStatusFilter?.();
    }
  }, [initialStatusFilter, onClearInitialStatusFilter]);

  useEffect(() => {
    if (editingId) return;
    setForm((prev) => {
      const nextS1 = spouse1CodeEdited ? prev.spouse1Code : nextAutoCodes[0];
      const nextS2 = spouse2CodeEdited ? prev.spouse2Code : nextAutoCodes[1];
      if (prev.spouse1Code === nextS1 && prev.spouse2Code === nextS2) return prev;
      return { ...prev, spouse1Code: nextS1, spouse2Code: nextS2 };
    });
  }, [editingId, spouse1CodeEdited, spouse2CodeEdited, nextAutoCodes]);

  const unlinkedIndividuals = useMemo(
    () => sortCouplesByRegistrationCode(couples.filter((c) => !isCoupleRecordLinked(c))),
    [couples]
  );

  const spouse1CodeCheck = useMemo(
    () =>
      validateRegistrationCode(
        form.spouse1Code,
        couples,
        editingId,
        'spouse1',
        form.registrationMode === 'couple' && form.spouse2Name.trim() ? form.spouse2Code : undefined
      ),
    [form.spouse1Code, form.spouse2Code, form.spouse2Name, form.registrationMode, couples, editingId]
  );

  const spouse2CodeCheck = useMemo(
    () =>
      form.registrationMode === 'couple' && form.spouse2Name.trim()
        ? validateRegistrationCode(
            form.spouse2Code,
            couples,
            editingId,
            'spouse2',
            form.spouse1Code
          )
        : null,
    [form.spouse2Code, form.spouse2Name, form.spouse1Code, form.registrationMode, couples, editingId]
  );

  const participationByCouple = useMemo(() => {
    const list = computeDetailedCoupleParticipation({ couples, events, attendance });
    return new Map(list.map((item) => [item.coupleId, item]));
  }, [couples, events, attendance]);

  const peopleCounts = useMemo(() => countMembersAndFamily(couples), [couples]);

  const statusCounts = useMemo(() => {
    let ativo = 0;
    let novo = 0;
    let visitante = 0;
    let afastado = 0;
    let atencao = 0;
    let individual = 0;
    for (const c of couples) {
      const st = getCoupleEffectiveStatus(c);
      const effectiveActive = isCoupleEffectivelyActive(c);
      if (!effectiveActive) {
        afastado++;
      } else if (st === 'novo') {
        novo++;
        ativo++;
      } else if (st === 'visitante') {
        visitante++;
      } else {
        ativo++;
      }
      if (!isCoupleRecordLinked(c)) individual++;
      const part = participationByCouple.get(c.id);
      if (effectiveActive && part?.needsAttention) atencao++;
    }
    return {
      all: couples.length,
      ativo,
      novo,
      visitante,
      afastado,
      atencao,
      individual,
    };
  }, [couples, participationByCouple]);

  const activeCouplesPct =
    peopleCounts.couplesCount > 0
      ? Math.round((peopleCounts.activeCouplesCount / peopleCounts.couplesCount) * 100)
      : 0;

  const filteredCouples = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortCouplesByRegistrationCode(
      couples.filter((c) => {
        const st = getCoupleEffectiveStatus(c);
        const effectiveActive = isCoupleEffectivelyActive(c);
        const part = participationByCouple.get(c.id);

        if (statusFilter === 'ativo' && (!effectiveActive || (st !== 'ativo' && st !== 'novo'))) {
          return false;
        }
        if (statusFilter === 'novo' && (!effectiveActive || st !== 'novo')) return false;
        if (statusFilter === 'visitante' && (!effectiveActive || st !== 'visitante')) return false;
        if (statusFilter === 'afastado' && effectiveActive) return false;
        if (statusFilter === 'atencao' && !(effectiveActive && part?.needsAttention)) return false;
        if (statusFilter === 'individual' && isCoupleRecordLinked(c)) return false;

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
          c.joinedDate,
          c.notes,
          COUPLE_STATUS_LABELS[st],
          ...(c.familyMembers ?? []).map((fm) => `${fm.name} ${fm.relationship}`),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
    );
  }, [couples, search, statusFilter, participationByCouple]);

  const extrasSummaryCount = useMemo(() => {
    let count = 0;
    if (form.address.trim()) count++;
    if (form.weddingDate.trim()) count++;
    if (form.notes.trim()) count++;
    count += form.familyMembers.length;
    return count;
  }, [form.address, form.weddingDate, form.notes, form.familyMembers.length]);

  const handleOpenLinkPanelFor = (memberId?: string) => {
    setLinkPanelOpen(true);
    setLinkError('');
    const candidates = unlinkedIndividuals;
    if (memberId) {
      setLinkPrimaryId(memberId);
      const other = candidates.find((c) => c.id !== memberId);
      setLinkSecondaryId(other?.id ?? '');
    } else {
      setLinkPrimaryId(candidates[0]?.id ?? '');
      setLinkSecondaryId(candidates[1]?.id ?? '');
    }
    setLinkWeddingDate('');
    setLinkJoinedDate('');
    setLinkStatus('ativo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitLinkCouple = (e: FormEvent) => {
    e.preventDefault();
    if (!linkPrimaryId || !linkSecondaryId) {
      setLinkError('Selecione os dois membros individuais que formarão o casal.');
      return;
    }
    if (linkPrimaryId === linkSecondaryId) {
      setLinkError('Escolha dois membros diferentes para vincular como casal.');
      return;
    }
    const wedRaw = linkWeddingDate.trim();
    const joinRaw = linkJoinedDate.trim();
    if (wedRaw && !parseFlexibleBirthDate(wedRaw)) {
      setLinkError('Data de casamento inválida (use DD/MM ou DD/MM/AAAA).');
      return;
    }
    if (joinRaw && !parseFlexibleBirthDate(joinRaw)) {
      setLinkError('Data de início no GP inválida (use DD/MM ou DD/MM/AAAA).');
      return;
    }
    onLinkMembersAsCouple(linkPrimaryId, linkSecondaryId, {
      weddingDate: wedRaw ? formatFullBirthDateBr(wedRaw) : undefined,
      joinedDate: joinRaw ? formatFullBirthDateBr(joinRaw) : undefined,
      groupStatus: linkStatus,
    });
    setLinkPanelOpen(false);
    setLinkPrimaryId('');
    setLinkSecondaryId('');
    setLinkWeddingDate('');
    setLinkJoinedDate('');
    setLinkError('');
  };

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
    const s2Name = form.registrationMode === 'couple' ? form.spouse2Name.trim() : '';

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
      groupStatus: form.groupStatus,
      active: form.groupStatus !== 'afastado',
    };

    const wasCreatingNew = !editingId;
    onSaveCouple(payload, editingId);
    if (wasCreatingNew && isRealAdmin && onUpdateMemberAccessConfig) {
      setRecentCreatedCode(s1CodeCheck.formatted);
    }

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

  useEffect(() => {
    if (!initialEditCoupleId) return;
    const target = couples.find((c) => c.id === initialEditCoupleId);
    if (target) {
      handleStartEdit(target);
    }
    onClearInitialEditCoupleId?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEditCoupleId, couples]);

  return (
    <div
      className={
        embedded
          ? 'space-y-5 pb-6 pt-1'
          : 'mx-auto max-w-[1200px] space-y-5 px-4 pb-16 pt-2 sm:px-6'
      }
      data-testid="members-view"
    >
      {/* Top Dashboard Summary */}
      <TabDashboardSummary
        ariaLabel="Resumo do cadastro de membros"
        testId="members-dashboard-summary"
        headerLeft={
          <span className="tabular-nums">
            <strong className="font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Resumo de Membros
            </strong>
            <span aria-hidden="true"> · </span>
            <span>
              Próximos códigos individuais: #{nextAutoCodes[0]} e #{nextAutoCodes[1]}
            </span>
          </span>
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-2">
            {unlinkedIndividuals.length >= 2 && (
              <button
                type="button"
                data-testid="open-link-members-btn"
                onClick={() =>
                  linkPanelOpen ? setLinkPanelOpen(false) : handleOpenLinkPanelFor()
                }
                className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#b88928] bg-[#fbf4e1] px-3 py-1.5 text-xs font-semibold text-[#7a540e] transition-colors hover:bg-[#f4e4bc] dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e] dark:hover:bg-[#2a200a]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{linkPanelOpen ? 'Fechar vínculo' : 'Vincular membros em casal'}</span>
              </button>
            )}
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
              className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-medium text-[#7a540e] transition-colors hover:border-[#8f6f22] hover:bg-[#faf4e4] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#d9b24c] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-black dark:hover:text-[#fff6dc]"
            >
              {isFormCollapsed ? (
                <>
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Novo cadastro</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Recolher cadastro</span>
                </>
              )}
            </button>
          </div>
        }
        items={[
          {
            id: 'active-couples',
            label: 'Casais ativos',
            value: peopleCounts.activeLinkedCouplesCount,
            suffix:
              peopleCounts.individualMembersCount > 0
                ? `+ ${peopleCounts.individualMembersCount} indiv.`
                : peopleCounts.inactiveCouplesCount > 0
                  ? `/ ${peopleCounts.couplesCount}`
                  : undefined,
            subtext:
              peopleCounts.inactiveCouplesCount === 0
                ? 'Todos contabilizados nos indicadores'
                : `${peopleCounts.inactiveCouplesCount} afastado(s)/inativo(s) fora dos ativos`,
            tone: 'gold',
            testId: 'members-metric-couples',
          },
          {
            id: 'total-people',
            label: 'Membros cadastrados',
            value: peopleCounts.activeMembersCount,
            suffix:
              peopleCounts.spousesCount !== peopleCounts.activeMembersCount
                ? `/ ${peopleCounts.spousesCount}`
                : undefined,
            subtext: `${peopleCounts.activeMembersCount} ativos com código${
              peopleCounts.familyMembersCount > 0
                ? ` · ${peopleCounts.familyMembersCount} familiares`
                : ''
            }`,
            tone: 'neutral',
            testId: 'members-metric-people',
          },
          {
            id: 'new-visitors',
            label: 'Novos e visitantes',
            value: statusCounts.novo + statusCounts.visitante,
            subtext: `${statusCounts.novo} novo(s) · ${statusCounts.visitante} visitante(s)`,
            tone: 'emerald',
            testId: 'members-metric-dates',
          },
          {
            id: 'attention-inactive',
            label: 'Atenção / Inativos',
            value: statusCounts.atencao,
            suffix: statusCounts.afastado > 0 ? `· ${statusCounts.afastado} inat.` : undefined,
            subtext:
              statusCounts.atencao > 0
                ? 'Acompanhar frequência e acolhimento'
                : 'Todos os ativos com boa assiduidade',
            tone: 'amber',
            testId: 'members-metric-phones',
          },
        ]}
        progress={{
          label: 'Registros ativos no grupo',
          valueText: `${peopleCounts.activeCouplesCount} de ${peopleCounts.couplesCount} (${activeCouplesPct}%)`,
          percent: activeCouplesPct,
        }}
      />

      {/* Central Única de Membros e Casais — Cross-tab Sync Banner */}
      <div
        data-testid="members-central-sync-banner"
        className="flex flex-col gap-2.5 rounded-xl border border-[#e3d7be] bg-[#faf7f0] px-4 py-3 text-xs text-[#4f483b] sm:flex-row sm:items-center sm:justify-between dark:border-[#3b2f13] dark:bg-[#080704] dark:text-[#c8bfa8]"
      >
        <div className="flex items-start gap-2.5 sm:items-center">
          <RefreshCw
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9c6b10] sm:mt-0 dark:text-[#d9b24c]"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5dc8e]">
              Gestão Integrada de Membros e Casais:
            </strong>{' '}
            cadastre membros individuais, vincule marido e esposa mantendo os códigos individuais e
            atualize a situação — tudo reflete automaticamente no{' '}
            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              Painel do Guia
            </strong>
            ,{' '}
            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              Frequência
            </strong>
            ,{' '}
            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              Calendário
            </strong>{' '}
            e{' '}
            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              Aniversariantes
            </strong>
            .
          </p>
        </div>

        {onNavigateTab && (
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(
              [
                { view: 'guide', label: 'Painel do Guia' },
                { view: 'analytics', label: 'Frequência' },
                { view: 'grid', label: 'Calendário' },
                { view: 'birthdays', label: 'Aniversariantes' },
              ] as { view: ViewMode; label: string }[]
            ).map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigateTab(item.view)}
                className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-white px-2 py-1 text-[11px] font-medium text-[#6e4c0e] transition-colors hover:border-[#8f6f22] hover:bg-[#f4ebd4] dark:border-[#3b2f13] dark:bg-black dark:text-[#d9b24c] dark:hover:border-[#d9b24c] dark:hover:text-[#fff2c2]"
              >
                <span>{item.label}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Inline Panel: Link Two Existing Individual Members Into a Couple */}
      {linkPanelOpen && (
        <section
          aria-labelledby="link-members-title"
          data-testid="link-members-panel"
          className="rounded-[14px] border border-[#b88928] bg-[#fbf6ea] p-4 sm:p-5 dark:border-[#d9b24c] dark:bg-[#0d0a04]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h2
                id="link-members-title"
                className="flex items-center gap-2 font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]"
              >
                <Link2 className="h-4 w-4 text-[#9a6f18] dark:text-[#d9b24c]" aria-hidden="true" />
                <span>Vincular dois membros já cadastrados como casal</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#6f6655] dark:text-[#a69d88]">
                Mantém os códigos, dados individuais e o histórico de frequência de ambos sem criar
                cadastros duplicados.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLinkPanelOpen(false)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#6f6655] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fechar</span>
            </button>
          </div>

          {unlinkedIndividuals.length < 2 ? (
            <p className="text-xs text-[#6f6655] dark:text-[#c8bfa8]">
              São necessários pelo menos dois membros individuais cadastrados para formar um vínculo
              conjugal.
            </p>
          ) : (
            <form onSubmit={handleSubmitLinkCouple} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label
                    htmlFor="link-member-1"
                    className="mb-1 block text-[11px] font-medium text-[#7a540e] dark:text-[#f5dc8e]"
                  >
                    1º Membro (Marido / Esposa)
                  </label>
                  <select
                    id="link-member-1"
                    value={linkPrimaryId}
                    onChange={(e) => {
                      setLinkPrimaryId(e.target.value);
                      if (linkError) setLinkError('');
                    }}
                    className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
                  >
                    <option value="">Selecionar 1º membro...</option>
                    {unlinkedIndividuals.map((m) => (
                      <option key={m.id} value={m.id}>
                        #{getCoupleSpouseCodes(m).spouse1Code || m.registrationCode} ·{' '}
                        {m.spouse1?.name || m.names}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label
                    htmlFor="link-member-2"
                    className="mb-1 block text-[11px] font-medium text-[#7a540e] dark:text-[#f5dc8e]"
                  >
                    2º Membro (Cônjuge)
                  </label>
                  <select
                    id="link-member-2"
                    value={linkSecondaryId}
                    onChange={(e) => {
                      setLinkSecondaryId(e.target.value);
                      if (linkError) setLinkError('');
                    }}
                    className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
                  >
                    <option value="">Selecionar 2º membro...</option>
                    {unlinkedIndividuals
                      .filter((m) => m.id !== linkPrimaryId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          #{getCoupleSpouseCodes(m).spouse1Code || m.registrationCode} ·{' '}
                          {m.spouse1?.name || m.names}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="link-joined-date"
                    className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                  >
                    Início no GP
                  </label>
                  <input
                    id="link-joined-date"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM/AAAA"
                    value={linkJoinedDate}
                    onChange={(e) =>
                      setLinkJoinedDate(formatBirthDateByMode(e.target.value, 'full'))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="link-status"
                    className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                  >
                    Situação
                  </label>
                  <select
                    id="link-status"
                    value={linkStatus}
                    onChange={(e) => setLinkStatus(e.target.value as CoupleGroupStatus)}
                    className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
                  >
                    {(Object.keys(COUPLE_STATUS_LABELS) as CoupleGroupStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {COUPLE_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="link-wedding-date"
                    className="text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                  >
                    Casamento (opcional):
                  </label>
                  <input
                    id="link-wedding-date"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM/AAAA"
                    value={linkWeddingDate}
                    onChange={(e) =>
                      setLinkWeddingDate(formatBirthDateByMode(e.target.value, 'full'))
                    }
                    className="h-8 w-32 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="confirm-link-members-btn"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#d9b24c] px-4 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-[#f2d98c]"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Confirmar vínculo de casal</span>
                </button>
              </div>

              {linkError && (
                <p role="alert" className="text-xs font-medium text-[#b45309] dark:text-[#ffc069]">
                  {linkError}
                </p>
              )}
            </form>
          )}
        </section>
      )}

      {/* Top Quick-Registration Bar (Couple or Individual Member) */}
      {!isFormCollapsed && (
        <section
          aria-labelledby="member-form-title"
          className={`rounded-[14px] border bg-white p-4 transition-colors sm:p-5 dark:bg-black ${
            editingId
              ? 'border-[#b88928] dark:border-[#d9b24c]'
              : 'border-[#e3d7be] dark:border-[#4a3a14]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="member-form-title"
                className="font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
              >
                {editingId
                  ? form.registrationMode === 'couple'
                    ? 'Editando casal'
                    : 'Editando membro individual'
                  : 'Cadastro de membro / casal'}
              </h2>

              <div
                role="group"
                aria-label="Tipo de vínculo do cadastro"
                className="inline-flex items-center rounded-lg border border-[#d6c39a] bg-[#faf7f0] p-0.5 dark:border-[#3a2d10] dark:bg-black"
              >
                <button
                  type="button"
                  data-testid="form-mode-couple"
                  aria-pressed={form.registrationMode === 'couple'}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, registrationMode: 'couple' }))
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    form.registrationMode === 'couple'
                      ? 'bg-[#d9b24c] text-black'
                      : 'text-[#5c5342] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]'
                  }`}
                >
                  <Users className="h-3 w-3" aria-hidden="true" />
                  <span>Casal vinculado</span>
                </button>
                <button
                  type="button"
                  data-testid="form-mode-individual"
                  aria-pressed={form.registrationMode === 'individual'}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      registrationMode: 'individual',
                      spouse2Name: '',
                      spouse2BirthDate: '',
                      spouse2Phone: '',
                    }))
                  }
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    form.registrationMode === 'individual'
                      ? 'bg-[#d9b24c] text-black'
                      : 'text-[#5c5342] hover:text-[#1e1b14] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]'
                  }`}
                >
                  <User className="h-3 w-3" aria-hidden="true" />
                  <span>Membro individual</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="member-joined-date"
                  className="text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                >
                  Início no GP:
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
                  className="h-8 w-28 rounded-lg border border-[#d6c39a] bg-white px-2 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="member-group-status"
                  className="text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                >
                  Situação:
                </label>
                <select
                  id="member-group-status"
                  value={form.groupStatus}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      groupStatus: e.target.value as CoupleGroupStatus,
                    }))
                  }
                  className="h-8 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs font-medium text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
                >
                  {(Object.keys(COUPLE_STATUS_LABELS) as CoupleGroupStatus[]).map((statusKey) => (
                    <option key={statusKey} value={statusKey}>
                      {COUPLE_STATUS_LABELS[statusKey]}
                    </option>
                  ))}
                </select>
              </div>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#6f6655] transition-colors hover:text-[#7a540e] dark:text-[#c8bfa8] dark:hover:text-[#f5dc8e]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cancelar edição</span>
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            {/* Compact Stacked-Linked Spouse Inputs (1º Membro + 2º Membro) */}
            <div className="divide-y divide-[#ece3cf] rounded-xl border border-[#e3d7be] bg-[#faf7f0] dark:divide-[#241c0b] dark:border-[#2f2510] dark:bg-[#040404]">
              {/* Spouse 1 Row */}
              <div className="p-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="member-spouse1-code"
                      className="mb-1 block text-[11px] font-medium text-[#8a6010] dark:text-[#d9b24c]"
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
                      className="h-9 w-full rounded-lg border border-[#caa655] bg-white px-2.5 text-center font-mono text-xs font-bold tracking-wider text-[#7a540e] tabular-nums placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#5a4518] dark:bg-black dark:text-[#f5dc8e] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="member-spouse1-name"
                      className="mb-1 block text-[11px] font-medium text-[#8a6010] dark:text-[#d9b24c]"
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
                      className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-spouse1-birth"
                      className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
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
                        className="h-9 w-full min-w-0 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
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
                      className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                    >
                      WhatsApp
                    </label>
                    <input
                      id="member-spouse1-phone"
                      type="tel"
                      value={form.spouse1Phone}
                      onChange={(e) => setForm({ ...form, spouse1Phone: e.target.value })}
                      placeholder="(00) 90000-0000"
                      className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>
                </div>
                {spouse1CodeCheck.duplicateCoupleName && (
                  <p className="mt-1.5 text-[11px] text-[#b45309] dark:text-[#ffc069]">
                    Código {spouse1CodeCheck.formatted} já está em uso por{' '}
                    {spouse1CodeCheck.duplicateCoupleName}.
                  </p>
                )}
              </div>

              {/* Spouse 2 Row (shown in Couple mode) */}
              {form.registrationMode === 'couple' && (
                <div className="p-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="member-spouse2-code"
                        className="mb-1 block text-[11px] font-medium text-[#8a6010] dark:text-[#d9b24c]"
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
                        className="h-9 w-full rounded-lg border border-[#caa655] bg-white px-2.5 text-center font-mono text-xs font-bold tracking-wider text-[#7a540e] tabular-nums placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#5a4518] dark:bg-black dark:text-[#f5dc8e] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label
                        htmlFor="member-spouse2-name"
                        className="mb-1 block text-[11px] font-medium text-[#8a6010] dark:text-[#d9b24c]"
                      >
                        2º Membro — Cônjuge (vinculado)
                      </label>
                      <input
                        id="member-spouse2-name"
                        type="text"
                        value={form.spouse2Name}
                        onChange={(e) => setForm({ ...form, spouse2Name: e.target.value })}
                        placeholder="Ex: Nauara Sousa"
                        className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-sm text-[#1e1b14] placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor="member-spouse2-birth"
                        className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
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
                          className="h-9 w-full min-w-0 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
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
                        className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                      >
                        WhatsApp
                      </label>
                      <input
                        id="member-spouse2-phone"
                        type="tel"
                        value={form.spouse2Phone}
                        onChange={(e) => setForm({ ...form, spouse2Phone: e.target.value })}
                        placeholder="(00) 90000-0000"
                        className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                      />
                    </div>
                  </div>
                  {spouse2CodeCheck?.duplicateCoupleName && (
                    <p className="mt-1.5 text-[11px] text-[#b45309] dark:text-[#ffc069]">
                      Código {spouse2CodeCheck.formatted} já está em uso por{' '}
                      {spouse2CodeCheck.duplicateCoupleName}.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Expandable Extra Details (Address, Wedding, Notes, Children/Family — NO codes for family) */}
            {showExtras && (
              <div className="space-y-3 border-t border-[#ece3cf] pt-3 dark:border-[#2c220d]">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label
                      htmlFor="member-address"
                      className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                    >
                      Endereço do lar
                    </label>
                    <input
                      id="member-address"
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Rua, número, bairro"
                      className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="member-wedding-date"
                      className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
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
                        className="h-9 w-full min-w-0 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                      />
                      <CalendarToggleIcon
                        label="Exibir aniversário de casamento no calendário"
                        value={form.showWeddingInCalendar}
                        onChange={(val) => setForm({ ...form, showWeddingInCalendar: val })}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="member-notes"
                      className="mb-1 block text-[11px] font-medium text-[#6f6655] dark:text-[#c8bfa8]"
                    >
                      Observações
                    </label>
                    <input
                      id="member-notes"
                      type="text"
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Restrições, preferências..."
                      className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                    />
                  </div>
                </div>

                {/* Compact Children / Family Rows (explicitly no registration code) */}
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-medium text-[#8a6010] dark:text-[#d9b24c]">
                        Filhos e familiares ({form.familyMembers.length})
                      </span>
                      <span className="text-[#7c725e] dark:text-[#8a816e]">
                        · Não precisam de código
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddFamilyRow}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] px-2.5 py-1 text-[11px] font-medium text-[#7a540e] transition-colors hover:border-[#8f6f22] hover:bg-[#faf4e4] dark:border-[#4a3a14] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c] dark:hover:bg-transparent dark:hover:text-[#fff6dc]"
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
                              className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] placeholder:text-[#9c927d] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <select
                              aria-label={`Parentesco do familiar ${idx + 1}`}
                              value={fm.relationship}
                              onChange={(e) =>
                                handleUpdateFamilyRow(fm.id, { relationship: e.target.value })
                              }
                              className="h-9 w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:focus:border-[#d9b24c]"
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
                              className="h-9 w-full min-w-0 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] placeholder:text-[#9c927d] tabular-nums focus:border-[#8f6f22] focus:outline-none dark:border-[#3f3112] dark:bg-black dark:text-[#f5efe0] dark:placeholder:text-[#7c7361] dark:focus:border-[#d9b24c]"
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
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#e3d7be] text-[#7c725e] transition-colors hover:border-[#d97706] hover:text-[#b45309] dark:border-[#2f2510] dark:text-[#a69d88] dark:hover:border-[#ff9a1f]/60 dark:hover:text-[#ffc069]"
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
              <p role="alert" className="text-xs font-medium text-[#b45309] dark:text-[#ffc069]">
                {error}
              </p>
            )}

            {/* Form Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#ece3cf] pt-3 dark:border-[#2c220d]">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-expanded={showExtras}
                  onClick={() => setShowExtras((prev) => !prev)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 py-1.5 text-xs font-medium text-[#5c5342] transition-colors hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#3a2d10] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {showExtras
                      ? 'Ocultar dados extras'
                      : 'Mais dados (endereço, casamento, filhos)'}
                  </span>
                  {extrasSummaryCount > 0 && (
                    <span className="text-[#8a6010] tabular-nums dark:text-[#d9b24c]">
                      ({extrasSummaryCount})
                    </span>
                  )}
                </button>

                <span className="hidden text-[11px] text-[#7c725e] md:inline dark:text-[#8a816e]">
                  Datas aceitam{' '}
                  <strong className="font-medium text-[#4f483b] dark:text-[#c8bfa8]">DD/MM</strong>{' '}
                  ou{' '}
                  <strong className="font-medium text-[#4f483b] dark:text-[#c8bfa8]">
                    DD/MM/AAAA
                  </strong>{' '}
                  · Ícone de calendário define exibição
                </span>
              </div>

              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-lg border border-[#d6c39a] px-3.5 py-2 text-xs font-medium text-[#5c5342] transition-colors hover:text-[#1e1b14] dark:border-[#4a3a14] dark:text-[#c8bfa8] dark:hover:text-[#f5efe0]"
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
                      <span>
                        {form.registrationMode === 'couple'
                          ? 'Adicionar casal'
                          : 'Adicionar membro'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Immediate Post-Registration Permissions Prompt for Admin */}
      {isRealAdmin &&
        onUpdateMemberAccessConfig &&
        recentCreatedCode &&
        (() => {
          const justCreated = couples.find(
            (c) =>
              c.registrationCode === recentCreatedCode ||
              c.spouse1?.registrationCode === recentCreatedCode
          );
          if (!justCreated) return null;
          return (
            <section
              aria-label="Marcar permissões do novo membro cadastrado"
              data-testid="post-register-permissions-box"
            >
              <InlineCouplePermissionsEditor
                couple={justCreated}
                config={memberAccessConfig}
                onChangeConfig={onUpdateMemberAccessConfig}
                titlePrefix="Novo membro cadastrado · Marcar permissões de acesso"
                onClose={() => setRecentCreatedCode(null)}
              />
            </section>
          );
        })()}

      {/* Full-Width Linked Couple Directory (Individually Coded Spouses Stacked & Linked) */}
      <section
        aria-labelledby="member-directory-title"
        className="overflow-hidden rounded-[14px] border border-[#e3d7be] bg-white dark:border-[#4a3a14] dark:bg-black"
      >
        {/* Directory Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#ece3cf] px-4 py-3.5 sm:px-5 dark:border-[#382b12]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2
                id="member-directory-title"
                className="font-serif-display text-xl font-bold text-[#7a540e] dark:text-[#f5dc8e]"
              >
                Relação de membros e casais
              </h2>
              <span className="text-xs text-[#6f6655] tabular-nums dark:text-[#a69d88]">
                {filteredCouples.length}{' '}
                {filteredCouples.length === 1 ? 'registro exibido' : 'registros exibidos'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <label htmlFor="members-search" className="sr-only">
                Buscar código, membro, familiar, telefone ou endereço
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6416] dark:text-[#e6c25e]"
                aria-hidden="true"
              />
              <input
                id="members-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, nome, filho ou WhatsApp..."
                className="gp-search-input h-9 w-full rounded-lg border border-[#cbb78c] bg-white py-1.5 pl-8 pr-8 text-xs font-medium text-[#14110c] placeholder:font-normal placeholder:text-[#786b56] focus:border-[#9a6f18] focus:ring-2 focus:ring-[#9a6f18]/20 focus:outline-none dark:border-[#5a4619] dark:bg-[#120f09] dark:text-[#fffdf7] dark:placeholder:text-[#9c917c] dark:focus:border-[#e6c25e] dark:focus:bg-[#17130c] dark:focus:ring-[#d9b24c]/25"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca de membros"
                  onClick={() => setSearch('')}
                  className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#6e614d] transition-colors hover:bg-[#f2ead9] hover:text-[#14110c] dark:text-[#c8bfa8] dark:hover:bg-[#241c0d] dark:hover:text-[#fffdf7]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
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
                    const resolvedStatus: CoupleGroupStatus =
                      c.groupStatus ?? (c.active ? 'ativo' : 'afastado');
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
                      COUPLE_STATUS_LABELS[resolvedStatus],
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
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6c39a] bg-white px-3 text-xs font-medium text-[#5c5342] transition-colors hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#3f3112] dark:bg-black dark:text-[#cfc6b0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
              >
                <Download
                  className="h-3.5 w-3.5 text-[#8a6010] dark:text-[#d9b24c]"
                  aria-hidden="true"
                />
                <span>Exportar CSV</span>
              </button>
            )}
            <span className="sr-only">
              {filteredCouples.length} registros
            </span>
          </div>
          </div>

          {/* Unified Status & Link Filters (Migrated from Gestão dos Casais) */}
          <div
            role="group"
            aria-label="Filtrar membros e casais por situação"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                { id: 'all', label: 'Todos', count: statusCounts.all },
                { id: 'ativo', label: 'Ativos', count: statusCounts.ativo },
                { id: 'novo', label: 'Novos', count: statusCounts.novo },
                { id: 'visitante', label: 'Visitantes', count: statusCounts.visitante },
                { id: 'atencao', label: 'Em atenção', count: statusCounts.atencao },
                ...(statusCounts.individual > 0
                  ? [
                      {
                        id: 'individual' as MemberListFilter,
                        label: 'Individuais',
                        count: statusCounts.individual,
                      },
                    ]
                  : []),
                { id: 'afastado', label: 'Inativos / Afastados', count: statusCounts.afastado },
              ] as { id: MemberListFilter; label: string; count: number }[]
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`members-filter-${tab.id}`}
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#b88928] bg-[#d9b24c] text-black'
                      : 'border-[#dfd2b5] bg-[#faf7f0] text-[#5c5342] hover:border-[#8f6f22] hover:text-[#1e1b14] dark:border-[#3a2d10] dark:bg-black dark:text-[#c8bfa8] dark:hover:border-[#d9b24c] dark:hover:text-[#f5efe0]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-black/80' : 'text-[#8c7b5c] dark:text-[#8a816e]'
                    }`}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column Header Row (Desktop) */}
        {filteredCouples.length > 0 && (
          <div
            aria-hidden="true"
            className="hidden grid-cols-12 items-center gap-3 border-b border-[#ece3cf] bg-[#faf7f0] px-5 py-2 text-[11px] font-medium text-[#6f6655] lg:grid dark:border-[#2c220d] dark:bg-[#050505] dark:text-[#a69d88]"
          >
            <div className="grid grid-cols-9 items-center gap-3 lg:col-span-8">
              <div className="col-span-5">Cód. · Membros e vínculo</div>
              <div className="col-span-2">Nascimento</div>
              <div className="col-span-2">WhatsApp</div>
            </div>
            <div className="lg:col-span-2">Situação · Freq.</div>
            <div className="text-right lg:col-span-2">Ações</div>
          </div>
        )}

        {/* Linked Couple Rows List */}
        {filteredCouples.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-7 w-7 text-[#8f6f22]" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-[#1e1b14] dark:text-[#f5efe0]">
              Nenhum casal encontrado.
            </p>
            <p className="mt-1 text-xs text-[#6f6655] dark:text-[#a69d88]">
              {search || statusFilter !== 'all'
                ? 'Tente limpar a busca ou mudar o filtro de situação.'
                : 'Use o cadastro acima para adicionar o primeiro casal do grupo.'}
            </p>
          </div>
        ) : (
          <ul
            className="divide-y divide-[#ece3cf] dark:divide-[#2c220d]"
            data-testid="members-couple-list"
          >
            {filteredCouples.map((couple, idx) => {
              const part = participationByCouple.get(couple.id);
              const isEditingThis = editingId === couple.id;
              const isExpanded = expandedCoupleId === couple.id;
              const isLinked = isCoupleRecordLinked(couple);
              const effectiveActive = isCoupleEffectivelyActive(couple);

              const fallbackNames = splitCoupleSpouseNames(couple.names);
              const { spouse1Code: rawS1Code, spouse2Code: rawS2Code } =
                getCoupleSpouseCodes(couple);

              const spouse1Name =
                couple.spouse1?.name?.trim() || fallbackNames.spouse1Name || couple.names;
              const spouse2Name =
                couple.spouse2?.name?.trim() || (!couple.spouse1 ? fallbackNames.spouse2Name : '');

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

              const resolvedGroupStatus = getCoupleEffectiveStatus(couple);

              const familyCount = couple.familyMembers?.length ?? 0;

              const coupleMetaParts: string[] = [];
              coupleMetaParts.push(isLinked ? 'Casal vinculado' : 'Membro individual');
              if (couple.joinedDate) {
                coupleMetaParts.push(`No GP desde ${formatFullBirthDateBr(couple.joinedDate)}`);
              }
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
                      ? 'bg-[#fbf4e1] dark:bg-[#0e0b04]'
                      : effectiveActive
                        ? 'hover:bg-[#faf7f0] dark:hover:bg-[#070707]'
                        : 'opacity-70 hover:bg-[#faf7f0] dark:opacity-65 dark:hover:bg-[#070707]'
                  }`}
                >
                  {/* Linked Couple / Member Block */}
                  <div className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:px-5 lg:grid-cols-12">
                    {/* Cols 1-3: Vertically Stacked Linked Spouses with Individual Code, Name, Birthday, WhatsApp */}
                    <div className="lg:col-span-8">
                      <div className="relative">
                        {memberLines.length === 2 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-[24px] top-[34px] bottom-[34px] hidden w-px bg-[#d6be86] sm:block dark:bg-[#6e551c]"
                          />
                        )}

                        <div className="space-y-2">
                          {memberLines.map((member, mIdx) => (
                            <div
                              key={member.key}
                              data-testid={`member-line-${member.code}`}
                              className={`grid grid-cols-1 items-center gap-y-1.5 gap-x-3 lg:grid-cols-9 ${
                                mIdx === 1
                                  ? 'border-t border-[#efe7d6] pt-2 dark:border-t-[#1c1609]'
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
                                  aria-label={`Código ${member.code} — ${member.name} (${isExpanded ? 'ocultar' : 'ver'} ficha)`}
                                  className={`relative z-10 flex h-8 min-w-[48px] shrink-0 items-center justify-center rounded-lg border px-2 font-mono text-xs font-bold tracking-wider tabular-nums transition-colors ${
                                    isEditingThis
                                      ? 'border-[#b88928] bg-[#f7ebd0] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e]'
                                      : effectiveActive
                                        ? 'border-[#d6c39a] bg-[#faf7f0] text-[#7a540e] hover:border-[#8f6f22] dark:border-[#5a4518] dark:bg-[#0a0a0a] dark:text-[#f5dc8e] dark:hover:border-[#d9b24c]'
                                        : 'border-[#e3d7be] bg-white text-[#8c816c] dark:border-[#2f2510] dark:bg-black dark:text-[#8a816e]'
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
                                      effectiveActive
                                        ? 'text-[#1e1b14] group-hover:text-[#7a540e] dark:text-[#f5dc8e] dark:group-hover:text-[#fff2c2]'
                                        : 'text-[#8c816c] line-through dark:text-[#9d9480]'
                                    }`}
                                  >
                                    {member.name}
                                  </span>
                                </button>
                              </div>

                              {/* Individual Birthday + Individual WhatsApp */}
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[58px] text-xs tabular-nums lg:contents lg:pl-0">
                                <div className="flex items-center gap-1.5 text-[#4f483b] lg:col-span-2 dark:text-[#cfc6b0]">
                                  <Cake
                                    className="h-3.5 w-3.5 shrink-0 text-[#9c6b10] dark:text-[#d9b24c]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {member.birth || (
                                      <span className="text-[#9c927d] dark:text-[#706757]">—</span>
                                    )}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5 text-[#4f483b] lg:col-span-2 dark:text-[#cfc6b0]">
                                  <Phone
                                    className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-[#72e0a1]"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    {member.phone || (
                                      <span className="text-[#9c927d] dark:text-[#706757]">—</span>
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Quiet Linked-Couple Meta Footer */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-[58px] text-[11px] text-[#6f6655] tabular-nums dark:text-[#9e9581]">
                        {coupleMetaParts.map((partText, pIdx) => (
                          <span key={pIdx} className="inline-flex items-center gap-2">
                            {pIdx > 0 && <span aria-hidden="true">·</span>}
                            <span
                              className={`max-w-[240px] truncate ${
                                pIdx === 0
                                  ? isLinked
                                    ? 'font-medium text-[#7a540e] dark:text-[#d9b24c]'
                                    : 'font-medium text-[#5c5342] dark:text-[#c8bfa8]'
                                  : ''
                              }`}
                            >
                              {partText}
                            </span>
                          </span>
                        ))}
                        {effectiveActive && part?.needsAttention && part.attentionReason && (
                          <span className="inline-flex items-center gap-1 font-medium text-[#b45309] dark:text-[#ffc069]">
                            <span aria-hidden="true">·</span>
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            <span>{part.attentionReason}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Col 4: Direct Status Selector + Joint Attendance % */}
                    <div className="flex flex-wrap items-center gap-2 pl-[58px] lg:col-span-2 lg:flex-col lg:items-start lg:gap-1 lg:pl-0">
                      <select
                        aria-label={`Situação de ${couple.names}`}
                        data-testid={`couple-status-select-${spouse1Code}`}
                        value={resolvedGroupStatus}
                        onChange={(e) =>
                          onUpdateCoupleGroupStatus(
                            couple.id,
                            e.target.value as CoupleGroupStatus
                          )
                        }
                        className={`h-7 max-w-[150px] rounded-md border px-2 text-[11px] font-medium focus:outline-none ${
                          resolvedGroupStatus === 'afastado'
                            ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300'
                            : resolvedGroupStatus === 'visitante'
                              ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200'
                              : resolvedGroupStatus === 'novo'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300'
                                : 'border-[#d6c39a] bg-[#faf7f0] text-[#1e1b14] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5efe0]'
                        }`}
                      >
                        {(Object.keys(COUPLE_STATUS_LABELS) as CoupleGroupStatus[]).map((k) => (
                          <option key={k} value={k}>
                            {COUPLE_STATUS_LABELS[k]}
                          </option>
                        ))}
                      </select>

                      <div className="text-[11px] tabular-nums text-[#6f6655] dark:text-[#a69d88]">
                        {part && part.meetingsEvaluated > 0 ? (
                          <span>
                            Freq.:{' '}
                            <strong className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                              {part.attendancePct}%
                            </strong>{' '}
                            ({ENGAGEMENT_STATUS_LABELS[part.engagementStatus]})
                          </span>
                        ) : (
                          <span>Sem registro de freq.</span>
                        )}
                      </div>
                    </div>

                    {/* Col 5: Quick Row Actions */}
                    <div className="flex flex-wrap items-center justify-start gap-1.5 pl-[58px] lg:col-span-2 lg:justify-end lg:pl-0">
                      {!isLinked && unlinkedIndividuals.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleOpenLinkPanelFor(couple.id)}
                          aria-label={`Vincular ${couple.names} como casal`}
                          title="Vincular com outro membro existente como casal"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#b88928] bg-[#fbf4e1] px-2 text-[11px] font-semibold text-[#7a540e] transition-colors hover:bg-[#f4e4bc] dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e]"
                        >
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Vincular</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCoupleId((prev) =>
                            prev === couple.id ? null : couple.id
                          )
                        }
                        aria-expanded={isExpanded}
                        aria-label={`${isExpanded ? 'Ocultar' : 'Ver'} ficha completa de ${couple.names}`}
                        title={isExpanded ? 'Ocultar ficha' : 'Consultar dados individuais e conjuntos'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#e3d7be] text-[#6f6655] transition-colors hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#2f2510] dark:text-[#a69d88] dark:hover:border-[#8f6f22] dark:hover:text-[#f5dc8e]"
                      >
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            isExpanded ? 'rotate-180 text-[#8a6010] dark:text-[#d9b24c]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isRealAdmin && onUpdateMemberAccessConfig && (
                        <button
                          type="button"
                          onClick={() =>
                            setPermissionsCoupleId((prev) =>
                              prev === couple.id ? null : couple.id
                            )
                          }
                          aria-expanded={permissionsCoupleId === couple.id}
                          aria-label={`Permissões de acesso de ${couple.names}`}
                          title="Liberar ou restringir abas para este membro"
                          className={`inline-flex h-8 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors ${
                            permissionsCoupleId === couple.id
                              ? 'border-[#9a6f18] bg-[#fbf4e1] text-[#7a540e] dark:border-[#d9b24c] dark:bg-[#1a1406] dark:text-[#f5dc8e]'
                              : 'border-[#d6c39a] text-[#7a540e] hover:border-[#8f6f22] dark:border-[#3a2d10] dark:text-[#d9b24c] dark:hover:border-[#d9b24c]'
                          }`}
                        >
                          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="lg:hidden">Permissões</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleStartEdit(couple)}
                        aria-label={`Editar ${couple.names}`}
                        title="Editar ficha"
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-[#d6c39a] px-2 text-xs font-medium text-[#1e1b14] transition-colors hover:border-[#8f6f22] hover:text-[#7a540e] dark:border-[#3a2d10] dark:text-[#f5efe0] dark:hover:border-[#d9b24c] dark:hover:text-[#f5dc8e]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="lg:hidden">Editar</span>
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
                            className="flex h-8 w-7 items-center justify-center rounded-md border border-[#d6c39a] text-[#6f6655] hover:text-[#1e1b14] dark:border-[#3a2d10] dark:text-[#a69d88] dark:hover:text-[#f5efe0]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Remover ${couple.names}`}
                          title="Remover registro"
                          onClick={() => setConfirmRemoveId(couple.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#7c725e] transition-colors hover:bg-[#f5efe0] hover:text-[#b45309] dark:text-[#9e9581] dark:hover:bg-[#121212] dark:hover:text-[#ffc069]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Tab Permissions Editor for this Member / Couple */}
                  {isRealAdmin &&
                    onUpdateMemberAccessConfig &&
                    permissionsCoupleId === couple.id && (
                      <div className="border-t border-[#ece3cf] px-4 py-3 sm:px-5 dark:border-[#251d0b]">
                        <InlineCouplePermissionsEditor
                          couple={couple}
                          config={memberAccessConfig}
                          onChangeConfig={onUpdateMemberAccessConfig}
                          onClose={() => setPermissionsCoupleId(null)}
                        />
                      </div>
                    )}

                  {/* Expanded Inline Details Panel (Individual + Joint Couple View) */}
                  {isExpanded && (
                    <div className="border-t border-[#ece3cf] bg-[#faf7f0] px-4 py-3.5 text-xs text-[#4f483b] sm:px-5 lg:pl-[78px] dark:border-[#251d0b] dark:bg-[#050505] dark:text-[#cfc6b0]">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        {/* Individual Spouses Info & Individual Attendance */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold text-[#8a6010] dark:text-[#d9b24c]">
                            {isLinked ? 'Cadastros individuais do casal' : 'Cadastro individual'}
                          </p>
                          <div className="space-y-0.5">
                            <p className="font-medium text-[#1e1b14] tabular-nums dark:text-[#f5efe0]">
                              <span className="mr-1.5 font-mono text-[11px] text-[#8a6010] dark:text-[#d9b24c]">
                                #{spouse1Code}
                              </span>
                              {spouse1Name}
                              {part && part.meetingsEvaluated > 0 && (
                                <span className="ml-2 text-[11px] font-normal text-emerald-700 dark:text-[#72e0a1]">
                                  · {part.spouse1Pct}% presença
                                </span>
                              )}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#6f6655] tabular-nums dark:text-[#a69d88]">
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
                                <span className="text-[#9c927d] dark:text-[#706757]">
                                  Sem dados adicionais
                                </span>
                              )}
                            </div>
                          </div>

                          {spouse2Name && (
                            <div className="space-y-0.5 border-t border-[#e3d7be] pt-1.5 dark:border-[#1e170a]">
                              <p className="font-medium text-[#1e1b14] tabular-nums dark:text-[#f5efe0]">
                                <span className="mr-1.5 font-mono text-[11px] text-[#8a6010] dark:text-[#d9b24c]">
                                  #{spouse2Code}
                                </span>
                                {spouse2Name}
                                {part && part.meetingsEvaluated > 0 && (
                                  <span className="ml-2 text-[11px] font-normal text-emerald-700 dark:text-[#72e0a1]">
                                    · {part.spouse2Pct}% presença
                                  </span>
                                )}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#6f6655] tabular-nums dark:text-[#a69d88]">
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
                                  <span className="text-[#9c927d] dark:text-[#706757]">
                                    Sem dados adicionais
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Consolidated Couple & Participation Details */}
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#8a6010] dark:text-[#d9b24c]">
                            Dados conjuntos e vínculo
                          </p>
                          <p className="text-[11px] text-[#5c5342] dark:text-[#c8bfa8]">
                            Vínculo:{' '}
                            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                              {isLinked ? 'Casal vinculado' : 'Membro individual'}
                            </strong>{' '}
                            · Situação:{' '}
                            <strong className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                              {COUPLE_STATUS_LABELS[resolvedGroupStatus]}
                            </strong>
                          </p>
                          {couple.joinedDate && (
                            <p className="text-[#6f6655] tabular-nums dark:text-[#a69d88]">
                              Início no GP: {formatFullBirthDateBr(couple.joinedDate)}
                            </p>
                          )}
                          {couple.weddingDate && (
                            <p className="flex items-center gap-1.5 text-[#4f483b] tabular-nums dark:text-[#cfc6b0]">
                              <Heart
                                className="h-3.5 w-3.5 shrink-0 text-[#b45309] dark:text-[#ffc069]"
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
                          {couple.address && (
                            <p className="flex items-start gap-1.5 text-[#4f483b] dark:text-[#cfc6b0]">
                              <MapPin
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a6010] dark:text-[#d9b24c]"
                                aria-hidden="true"
                              />
                              <span>{couple.address}</span>
                            </p>
                          )}
                          {couple.notes && (
                            <p className="italic text-[#6f6655] dark:text-[#a69d88]">
                              Obs.: {couple.notes}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 pt-1.5">
                            {onOpenCoupleInFrequency && (
                              <button
                                type="button"
                                onClick={() => onOpenCoupleInFrequency(couple.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#d6c39a] bg-white px-2.5 py-1 text-[11px] font-medium text-[#7a540e] transition-colors hover:border-[#8f6f22] dark:border-[#3a2d10] dark:bg-black dark:text-[#f5dc8e]"
                              >
                                <span>Histórico em Frequência</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                            {isLinked && (
                              <button
                                type="button"
                                onClick={() => setConfirmUnlinkCouple(couple)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#e3d7be] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6f6655] transition-colors hover:border-[#b45309] hover:text-[#b45309] dark:border-[#2f2510] dark:bg-black dark:text-[#a69d88] dark:hover:border-[#ff9a1f] dark:hover:text-[#ffc069]"
                              >
                                <Unlink className="h-3 w-3" aria-hidden="true" />
                                <span>Desvincular casal</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onToggleCoupleActive(couple.id)}
                              className="inline-flex items-center rounded-md border border-[#e3d7be] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5c5342] hover:border-[#8f6f22] dark:border-[#2f2510] dark:bg-black dark:text-[#c8bfa8]"
                            >
                              {effectiveActive ? 'Marcar como inativo' : 'Reativar no grupo'}
                            </button>
                          </div>
                        </div>

                        {/* Family Members (no codes) */}
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-[#8a6010] dark:text-[#d9b24c]">
                            Filhos e familiares ({familyCount})
                          </p>
                          {familyCount === 0 ? (
                            <p className="text-[#9c927d] dark:text-[#706757]">
                              Nenhum familiar cadastrado.
                            </p>
                          ) : (
                            <ul className="space-y-1">
                              {(couple.familyMembers ?? []).map((fm) => (
                                <li
                                  key={fm.id}
                                  className="flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums"
                                >
                                  <span className="font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                                    {fm.name}
                                  </span>
                                  <span className="text-[#6f6655] dark:text-[#a69d88]">
                                    ({fm.relationship})
                                  </span>
                                  {fm.birthDate && (
                                    <span className="text-[#4f483b] dark:text-[#cfc6b0]">
                                      {formatFullBirthDateBr(fm.birthDate)}
                                    </span>
                                  )}
                                  <span
                                    className={
                                      fm.showBirthdayInCalendar
                                        ? 'text-emerald-700 dark:text-[#72e0a1]'
                                        : 'text-[#9c927d] dark:text-[#706757]'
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

      <ConfirmRestoreModal
        open={Boolean(confirmUnlinkCouple)}
        eyebrow="Vínculo Conjugal"
        variant="edit"
        title={`Desvincular ${confirmUnlinkCouple?.names ?? 'casal'} em 2 membros individuais?`}
        description="Os dois cadastros individuais, seus códigos numéricos e o histórico individual de frequência serão preservados separadamente."
        confirmLabel="Sim, desvincular"
        onCancel={() => setConfirmUnlinkCouple(null)}
        onConfirm={() => {
          if (confirmUnlinkCouple) {
            onUnlinkCouple(confirmUnlinkCouple.id);
          }
          setConfirmUnlinkCouple(null);
        }}
      />
    </div>
  );
}
