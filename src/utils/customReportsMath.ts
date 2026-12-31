import {
  AttendanceMap,
  BirthdayMember,
  CalendarEvent,
  CoupleGroupStatus,
  GroupAction,
  GroupCouple,
  LeadershipConfig,
  MonthlyThemePlan,
} from '../types/calendar';
import { formatShortDate } from './calendarMath';
import {
  COUPLE_STATUS_LABELS,
  MEETING_STATUS_LABELS,
  computeDetailedCoupleParticipation,
  getCoupleEffectiveStatus,
} from './guidePlannerMath';
import {
  getCoupleSpouseCodes,
  getDisplayRegistrationCode,
  sortCouplesByRegistrationCode,
  splitCoupleSpouseNames,
} from './memberCode';
import { isCoupleEffectivelyActive, isCoupleRecordLinked } from './memberSync';
import { formatBirthDateBr, formatFullBirthDateBr } from './nameFormat';

const REPORT_LEADER_ROLE_LABELS: Record<string, string> = {
  guia: 'Guia',
  aprendiz: 'Aprendiz',
  anfitriao: 'Anfitrião',
  apoio: 'Apoio',
};

const REPORT_ACTION_STATUS_LABELS: Record<string, string> = {
  planejada: 'Planejada',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export type CustomReportSectionId =
  | 'cadastro_casal'
  | 'cadastro_familia'
  | 'relacao_membros_familia'
  | 'relacao_todos_membros'
  | 'aniversariantes_datas'
  | 'frequencia_assiduidade'
  | 'calendario_planejamento'
  | 'lideranca_acoes';

export type CustomReportStatusFilter = 'all' | 'active' | 'new_visitor' | 'inactive';

export interface CustomReportSectionDefinition {
  id: CustomReportSectionId;
  title: string;
  shortTitle: string;
  description: string;
  category: 'pessoas' | 'gestao' | 'eventos';
}

export const CUSTOM_REPORT_SECTIONS: CustomReportSectionDefinition[] = [
  {
    id: 'cadastro_casal',
    title: 'Cadastro do Casal',
    shortTitle: 'Casais',
    description:
      'Ficha dos casais com nomes completos dos dois cônjuges, códigos, WhatsApp, casamento e endereço.',
    category: 'pessoas',
  },
  {
    id: 'cadastro_familia',
    title: 'Cadastro da Família',
    shortTitle: 'Famílias',
    description:
      'Ficha completa de cada família reunindo titular, cônjuge, filhos/familiares, endereço e observações.',
    category: 'pessoas',
  },
  {
    id: 'relacao_membros_familia',
    title: 'Relação de Membros da Família',
    shortTitle: 'Filhos e Familiares',
    description:
      'Relação de todos os filhos e familiares vinculados por família, com parentesco e nascimento.',
    category: 'pessoas',
  },
  {
    id: 'relacao_todos_membros',
    title: 'Relação de Todos os Membros',
    shortTitle: 'Todos os Membros',
    description:
      'Lista geral unificada com nome completo de todos os integrantes (titulares, cônjuges e familiares).',
    category: 'pessoas',
  },
  {
    id: 'aniversariantes_datas',
    title: 'Aniversariantes e Datas de Casamento',
    shortTitle: 'Aniversários',
    description:
      'Aniversários cadastrados ordenados por mês e datas de casamento das famílias do grupo.',
    category: 'pessoas',
  },
  {
    id: 'frequencia_assiduidade',
    title: 'Frequência e Assiduidade',
    shortTitle: 'Frequência',
    description:
      'Resumo de presença por família nas reuniões avaliadas, presenças parciais, ausências e percentual.',
    category: 'gestao',
  },
  {
    id: 'calendario_planejamento',
    title: 'Calendário e Planejamento Anual',
    shortTitle: 'Calendário',
    description:
      'Temas mensais do ano e relação cronológica dos encontros planejados com datas, horários e anfitriões.',
    category: 'gestao',
  },
  {
    id: 'lideranca_acoes',
    title: 'Liderança e Ações Pastorais',
    shortTitle: 'Liderança e Ações',
    description:
      'Estrutura atual de liderança do grupo e quadro de ações pastorais e tarefas acompanhadas.',
    category: 'gestao',
  },
];

export interface CoupleReportRow {
  coupleId: string;
  codes: string;
  spouse1Name: string;
  spouse1Birth: string;
  spouse1Phone: string;
  spouse2Name: string;
  spouse2Birth: string;
  spouse2Phone: string;
  weddingDate: string;
  joinedDate: string;
  address: string;
  statusLabel: string;
}

export interface FamilyReportRow {
  coupleId: string;
  familyLabel: string;
  codes: string;
  heads: { code: string; name: string; birth: string; phone: string }[];
  familyMembers: { name: string; relationship: string; birth: string; inCalendar: boolean }[];
  totalMembers: number;
  weddingDate: string;
  joinedDate: string;
  address: string;
  notes: string;
  statusLabel: string;
}

export interface FamilyDependentRow {
  familyLabel: string;
  name: string;
  relationship: string;
  birth: string;
  inCalendar: boolean;
  familyStatus: string;
}

export interface AllMemberRow {
  code: string;
  name: string;
  roleLabel: string;
  familyLabel: string;
  birth: string;
  phone: string;
  statusLabel: string;
}

export interface BirthdayDateRow {
  month: number;
  day: number;
  dateLabel: string;
  name: string;
  kind: 'Aniversário' | 'Casamento';
  note: string;
}

export interface AttendanceSummaryRow {
  coupleId: string;
  fullName: string;
  statusLabel: string;
  meetingsEvaluated: number;
  couplePresent: number;
  partialPresent: number;
  absent: number;
  attendancePct: number;
}

export interface CalendarMeetingRow {
  date: string;
  dateLabel: string;
  time: string;
  title: string;
  label: string;
  host: string;
  location: string;
  minister: string;
  statusLabel: string;
}

export interface CustomReportBundle {
  groupName: string;
  calendarYear: number;
  generatedAtIso: string;
  statusFilter: CustomReportStatusFilter;
  selectedSections: CustomReportSectionId[];
  totals: {
    familiesCount: number;
    couplesCount: number;
    dependentsCount: number;
    allMembersCount: number;
    meetingsCount: number;
  };
  coupleRows: CoupleReportRow[];
  familyRows: FamilyReportRow[];
  dependentRows: FamilyDependentRow[];
  allMemberRows: AllMemberRow[];
  birthdayRows: BirthdayDateRow[];
  attendanceRows: AttendanceSummaryRow[];
  averageAttendancePct: number;
  monthThemes: { month: number; title: string; mainVerse: string }[];
  meetingRows: CalendarMeetingRow[];
  leaders: { roleLabel: string; name: string; phone: string }[];
  actions: { title: string; dateLabel: string; responsible: string; statusLabel: string }[];
}

function resolveSpouseFullNames(couple: GroupCouple): {
  spouse1Name: string;
  spouse2Name: string;
  familyLabel: string;
} {
  const fallback = splitCoupleSpouseNames(couple.names);
  const spouse1Name = couple.spouse1?.name?.trim() || fallback.spouse1Name || couple.names.trim();
  const spouse2Name =
    couple.spouse2?.name?.trim() || (!couple.spouse1 ? fallback.spouse2Name : '');
  const familyLabel = spouse2Name ? `${spouse1Name} e ${spouse2Name}` : spouse1Name;
  return { spouse1Name, spouse2Name, familyLabel };
}

export function filterCouplesByReportStatus(
  couples: GroupCouple[],
  statusFilter: CustomReportStatusFilter
): GroupCouple[] {
  return sortCouplesByRegistrationCode(
    couples.filter((c) => {
      const effectiveActive = isCoupleEffectivelyActive(c);
      const st: CoupleGroupStatus = getCoupleEffectiveStatus(c);
      if (statusFilter === 'active') return effectiveActive;
      if (statusFilter === 'new_visitor') {
        return effectiveActive && (st === 'novo' || st === 'visitante');
      }
      if (statusFilter === 'inactive') return !effectiveActive;
      return true;
    })
  );
}

export function buildCustomReportBundle(params: {
  groupName: string;
  calendarYear: number;
  selectedSections: CustomReportSectionId[];
  statusFilter?: CustomReportStatusFilter;
  couples: GroupCouple[];
  birthdays: BirthdayMember[];
  events: CalendarEvent[];
  attendance: AttendanceMap;
  monthlyThemes: Record<string, MonthlyThemePlan>;
  monthThemesMap?: Record<number, string>;
  leadership: LeadershipConfig;
  actions: GroupAction[];
  nowIso?: string;
}): CustomReportBundle {
  const statusFilter = params.statusFilter ?? 'all';
  const filteredCouples = filterCouplesByReportStatus(params.couples, statusFilter);

  const coupleRows: CoupleReportRow[] = [];
  const familyRows: FamilyReportRow[] = [];
  const dependentRows: FamilyDependentRow[] = [];
  const allMemberRows: AllMemberRow[] = [];
  const birthdayRows: BirthdayDateRow[] = [];

  filteredCouples.forEach((couple, idx) => {
    const { spouse1Name, spouse2Name, familyLabel } = resolveSpouseFullNames(couple);
    const { spouse1Code: r1, spouse2Code: r2 } = getCoupleSpouseCodes(couple);
    const s1Code = getDisplayRegistrationCode(r1, idx * 2 + 1);
    const s2Code = spouse2Name ? getDisplayRegistrationCode(r2, idx * 2 + 2) : '';
    const s1Birth = couple.spouse1?.birthDate ? formatFullBirthDateBr(couple.spouse1.birthDate) : '';
    const s2Birth = couple.spouse2?.birthDate ? formatFullBirthDateBr(couple.spouse2.birthDate) : '';
    const s1Phone = couple.spouse1?.phone || couple.phone || '';
    const s2Phone = couple.spouse2?.phone || '';
    const statusLabel = COUPLE_STATUS_LABELS[getCoupleEffectiveStatus(couple)];
    const weddingDate = couple.weddingDate ? formatFullBirthDateBr(couple.weddingDate) : '';
    const joinedDate = couple.joinedDate ? formatFullBirthDateBr(couple.joinedDate) : '';
    const address = couple.address?.trim() ?? '';
    const notes = couple.notes?.trim() ?? '';

    const famList = (couple.familyMembers ?? []).map((fm) => ({
      name: fm.name.trim(),
      relationship: fm.relationship || 'Familiar',
      birth: fm.birthDate ? formatFullBirthDateBr(fm.birthDate) : '',
      inCalendar: fm.showBirthdayInCalendar !== false,
    }));

    if (isCoupleRecordLinked(couple) && spouse2Name) {
      coupleRows.push({
        coupleId: couple.id,
        codes: `${s1Code} · ${s2Code}`,
        spouse1Name,
        spouse1Birth: s1Birth,
        spouse1Phone: s1Phone,
        spouse2Name,
        spouse2Birth: s2Birth,
        spouse2Phone: s2Phone,
        weddingDate,
        joinedDate,
        address,
        statusLabel,
      });
    }

    const heads = [
      { code: s1Code, name: spouse1Name, birth: s1Birth, phone: s1Phone },
      ...(spouse2Name ? [{ code: s2Code, name: spouse2Name, birth: s2Birth, phone: s2Phone }] : []),
    ];

    familyRows.push({
      coupleId: couple.id,
      familyLabel,
      codes: s2Code ? `${s1Code} · ${s2Code}` : s1Code,
      heads,
      familyMembers: famList,
      totalMembers: heads.length + famList.length,
      weddingDate,
      joinedDate,
      address,
      notes,
      statusLabel,
    });

    allMemberRows.push({
      code: s1Code,
      name: spouse1Name,
      roleLabel: spouse2Name ? '1º Cônjuge / Titular' : 'Titular',
      familyLabel,
      birth: s1Birth,
      phone: s1Phone,
      statusLabel,
    });

    if (spouse2Name) {
      allMemberRows.push({
        code: s2Code,
        name: spouse2Name,
        roleLabel: '2º Cônjuge',
        familyLabel,
        birth: s2Birth,
        phone: s2Phone,
        statusLabel,
      });
    }

    for (const fm of famList) {
      dependentRows.push({
        familyLabel,
        name: fm.name,
        relationship: fm.relationship,
        birth: fm.birth,
        inCalendar: fm.inCalendar,
        familyStatus: statusLabel,
      });
      allMemberRows.push({
        code: '—',
        name: fm.name,
        roleLabel: fm.relationship,
        familyLabel,
        birth: fm.birth,
        phone: '',
        statusLabel,
      });
    }

    if (couple.weddingDate) {
      const dm = formatBirthDateBr(couple.weddingDate);
      const match = /^(\d{2})\/(\d{2})$/.exec(dm);
      if (match) {
        birthdayRows.push({
          month: Number(match[2]),
          day: Number(match[1]),
          dateLabel: dm,
          name: familyLabel,
          kind: 'Casamento',
          note: weddingDate,
        });
      }
    }
  });

  // Add all registered birthdays (full names preserved)
  for (const b of params.birthdays) {
    birthdayRows.push({
      month: b.month,
      day: b.day,
      dateLabel: `${String(b.day).padStart(2, '0')}/${String(b.month).padStart(2, '0')}`,
      name: b.name.trim(),
      kind: 'Aniversário',
      note: b.note?.trim() ?? '',
    });
  }
  birthdayRows.sort(
    (a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name, 'pt-BR')
  );

  // Attendance summary for filtered couples
  const participation = computeDetailedCoupleParticipation({
    couples: filteredCouples,
    events: params.events,
    attendance: params.attendance,
  });
  const attendanceRows: AttendanceSummaryRow[] = participation.map((row) => ({
    coupleId: row.coupleId,
    fullName: row.fullName,
    statusLabel: COUPLE_STATUS_LABELS[row.status],
    meetingsEvaluated: row.meetingsEvaluated,
    couplePresent: row.couplePresentCount,
    partialPresent: row.spouse1OnlyCount + row.spouse2OnlyCount,
    absent: row.absentCount,
    attendancePct: row.attendancePct,
  }));
  const evaluatedRows = attendanceRows.filter((r) => r.meetingsEvaluated > 0);
  const averageAttendancePct =
    evaluatedRows.length > 0
      ? Math.round(
          evaluatedRows.reduce((acc, r) => acc + r.attendancePct, 0) / evaluatedRows.length
        )
      : 0;

  // Month themes for calendarYear
  const monthThemes: { month: number; title: string; mainVerse: string }[] = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${params.calendarYear}-${String(m).padStart(2, '0')}`;
    const plan = params.monthlyThemes[key];
    const title = plan?.title?.trim() || params.monthThemesMap?.[m]?.trim() || '';
    const mainVerse = plan?.mainVerse?.trim() || '';
    if (title) {
      monthThemes.push({ month: m, title, mainVerse });
    }
  }

  // Events for calendarYear
  const meetingRows: CalendarMeetingRow[] = [...params.events]
    .filter((evt) => evt.date.startsWith(`${params.calendarYear}-`))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map((evt) => ({
      date: evt.date,
      dateLabel: formatShortDate(evt.date),
      time: evt.time || '',
      title: evt.title,
      label: evt.label || '',
      host: evt.host || 'A definir',
      location: evt.location || 'A definir',
      minister: evt.minister || '',
      statusLabel: MEETING_STATUS_LABELS[evt.status ?? 'planejada'],
    }));

  const leaders = (params.leadership.leaders ?? [])
    .filter((l) => l.isCurrent)
    .map((l) => ({
      roleLabel: REPORT_LEADER_ROLE_LABELS[l.role] ?? l.role,
      name: l.name,
      phone: l.phone || '',
    }));

  const actions = [...params.actions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((a) => ({
      title: a.title,
      dateLabel: a.date ? formatShortDate(a.date) : 'Sem data',
      responsible: a.responsible || 'Equipe',
      statusLabel: REPORT_ACTION_STATUS_LABELS[a.status] ?? a.status,
    }));

  return {
    groupName: params.groupName,
    calendarYear: params.calendarYear,
    generatedAtIso: params.nowIso ?? new Date().toISOString(),
    statusFilter,
    selectedSections: params.selectedSections,
    totals: {
      familiesCount: familyRows.length,
      couplesCount: coupleRows.length,
      dependentsCount: dependentRows.length,
      allMembersCount: allMemberRows.length,
      meetingsCount: meetingRows.length,
    },
    coupleRows,
    familyRows,
    dependentRows,
    allMemberRows,
    birthdayRows,
    attendanceRows,
    averageAttendancePct,
    monthThemes,
    meetingRows,
    leaders,
    actions,
  };
}

export function buildCustomReportShareText(bundle: CustomReportBundle): string {
  const lines: string[] = [];
  const selected = new Set(bundle.selectedSections);
  const dateStr = new Date(bundle.generatedAtIso).toLocaleDateString('pt-BR');

  lines.push(`*${bundle.groupName} — Relatório Personalizado (${bundle.calendarYear})*`);
  lines.push(`Gerado em ${dateStr}`);
  lines.push('');

  if (selected.has('cadastro_casal')) {
    lines.push(`*CADASTRO DE CASAIS (${bundle.coupleRows.length})*`);
    for (const c of bundle.coupleRows) {
      lines.push(
        `• [#${c.codes}] ${c.spouse1Name} e ${c.spouse2Name} (${c.statusLabel})${
          c.weddingDate ? ` · Casam.: ${c.weddingDate}` : ''
        }`
      );
    }
    lines.push('');
  }

  if (selected.has('cadastro_familia')) {
    lines.push(`*CADASTRO DA FAMÍLIA (${bundle.familyRows.length})*`);
    for (const f of bundle.familyRows) {
      const famStr =
        f.familyMembers.length > 0
          ? ` | Familiares: ${f.familyMembers.map((m) => `${m.name} (${m.relationship})`).join(', ')}`
          : '';
      lines.push(`• [#${f.codes}] ${f.familyLabel} (${f.totalMembers} integrantes)${famStr}`);
    }
    lines.push('');
  }

  if (selected.has('relacao_membros_familia')) {
    lines.push(`*RELAÇÃO DE FILHOS E FAMILIARES (${bundle.dependentRows.length})*`);
    if (bundle.dependentRows.length === 0) {
      lines.push('Nenhum filho ou familiar cadastrado neste filtro.');
    } else {
      for (const d of bundle.dependentRows) {
        lines.push(
          `• ${d.name} (${d.relationship}) — Família: ${d.familyLabel}${
            d.birth ? ` · Nasc.: ${d.birth}` : ''
          }`
        );
      }
    }
    lines.push('');
  }

  if (selected.has('relacao_todos_membros')) {
    lines.push(`*RELAÇÃO DE TODOS OS MEMBROS (${bundle.allMemberRows.length})*`);
    for (const m of bundle.allMemberRows) {
      lines.push(
        `• ${m.code !== '—' ? `#${m.code} ` : ''}${m.name} (${m.roleLabel})${
          m.phone ? ` · ${m.phone}` : ''
        }`
      );
    }
    lines.push('');
  }

  if (selected.has('aniversariantes_datas')) {
    lines.push(`*ANIVERSARIANTES E DATAS ESPECIAIS (${bundle.birthdayRows.length})*`);
    for (const b of bundle.birthdayRows) {
      lines.push(`• ${b.dateLabel} — ${b.name} (${b.kind})`);
    }
    lines.push('');
  }

  if (selected.has('frequencia_assiduidade')) {
    lines.push(`*FREQUÊNCIA E ASSIDUIDADE (Média: ${bundle.averageAttendancePct}%)*`);
    for (const a of bundle.attendanceRows) {
      lines.push(
        `• ${a.fullName}: ${a.attendancePct}% (${a.couplePresent} completas, ${a.partialPresent} parciais, ${a.absent} ausências)`
      );
    }
    lines.push('');
  }

  if (selected.has('calendario_planejamento')) {
    lines.push(`*CALENDÁRIO E PLANEJAMENTO ${bundle.calendarYear} (${bundle.meetingRows.length} encontros)*`);
    for (const m of bundle.meetingRows.slice(0, 40)) {
      lines.push(`• ${m.dateLabel} ${m.time} — ${m.title} (Anfitrião: ${m.host})`);
    }
    lines.push('');
  }

  if (selected.has('lideranca_acoes')) {
    lines.push(`*LIDERANÇA (${bundle.leaders.length}) E AÇÕES PASTORAIS (${bundle.actions.length})*`);
    for (const l of bundle.leaders) {
      lines.push(`• ${l.roleLabel}: ${l.name}${l.phone ? ` (${l.phone})` : ''}`);
    }
    for (const act of bundle.actions) {
      lines.push(`• [${act.statusLabel}] ${act.title} — ${act.dateLabel} (${act.responsible})`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
