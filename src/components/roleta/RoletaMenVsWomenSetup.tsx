import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { GroupCouple } from '../../types/calendar';
import {
  MenVsWomenMember,
  MenVsWomenTeamId,
  SpecialResourcesMode,
} from '../../types/roleta';
import {
  buildMenVsWomenTeams,
  moveMemberBetweenTeams,
} from '../../utils/roletaShuffle';

export interface MenVsWomenLaunchConfig {
  menMembers: MenVsWomenMember[];
  womenMembers: MenVsWomenMember[];
  representativeMode: 'auto' | 'manual';
  alternateTeams: boolean;
  reboundEnabled: boolean;
  specialResourcesEnabled: boolean;
  specialResourcesMode: SpecialResourcesMode;
  questionCount: number;
  timerSec: number;
}

interface RoletaMenVsWomenSetupProps {
  couples: GroupCouple[];
  defaultSpecialResourcesEnabled: boolean;
  defaultSpecialResourcesMode: SpecialResourcesMode;
  defaultTimerSec: number;
  onLaunch: (config: MenVsWomenLaunchConfig) => void;
}

export const RoletaMenVsWomenSetup: React.FC<RoletaMenVsWomenSetupProps> = ({
  couples,
  defaultSpecialResourcesEnabled,
  defaultSpecialResourcesMode,
  defaultTimerSec,
  onLaunch,
}) => {
  const initialSplit = useMemo(() => buildMenVsWomenTeams(couples), [couples]);

  const [menMembers, setMenMembers] = useState<MenVsWomenMember[]>(initialSplit.homens);
  const [womenMembers, setWomenMembers] = useState<MenVsWomenMember[]>(initialSplit.mulheres);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberTeam, setNewMemberTeam] = useState<MenVsWomenTeamId>('homens');

  const [representativeMode, setRepresentativeMode] = useState<'auto' | 'manual'>('auto');
  const [alternateTeams, setAlternateTeams] = useState(true);
  const [reboundEnabled, setReboundEnabled] = useState(true);
  const [specialResourcesEnabled, setSpecialResourcesEnabled] = useState(
    defaultSpecialResourcesEnabled
  );
  const [specialResourcesMode, setSpecialResourcesMode] = useState<SpecialResourcesMode>(
    defaultSpecialResourcesMode
  );
  const [questionCount, setQuestionCount] = useState(10);
  const [timerSec, setTimerSec] = useState(defaultTimerSec || 30);

  const handleMoveMember = (memberId: string) => {
    const moved = moveMemberBetweenTeams({ homens: menMembers, mulheres: womenMembers }, memberId);
    setMenMembers(moved.homens);
    setWomenMembers(moved.mulheres);
  };

  const handleAddMember = () => {
    const clean = newMemberName.trim();
    if (!clean) return;
    const member: MenVsWomenMember = {
      id: `mvw-extra-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      team: newMemberTeam,
    };
    if (newMemberTeam === 'homens') {
      setMenMembers((prev) => [...prev, member]);
    } else {
      setWomenMembers((prev) => [...prev, member]);
    }
    setNewMemberName('');
  };

  const handleResetTeams = () => {
    const fresh = buildMenVsWomenTeams(couples);
    setMenMembers(fresh.homens);
    setWomenMembers(fresh.mulheres);
  };

  const canLaunch = menMembers.length > 0 && womenMembers.length > 0;

  return (
    <div className="space-y-5" data-testid="roleta-mvw-setup">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#4a3a14] bg-gradient-to-br from-[#1b140d] via-[#13100b] to-[#0d0b08] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b24c]">
              <Users className="h-4 w-4" />
              <span>Desafio dos Casais · Disputa Saudável</span>
            </div>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#f7f2e7]">
              Homens contra Mulheres
            </h2>
            <p className="max-w-2xl text-sm text-[#c8bda6]">
              Os esposos e esposas dos casais ativos já foram organizados automaticamente. Você pode
              mover qualquer participante com um clique antes de iniciar a roleta das equipes.
            </p>
          </div>
          <button
            type="button"
            data-testid="roleta-mvw-launch-btn"
            disabled={!canLaunch}
            onClick={() =>
              onLaunch({
                menMembers,
                womenMembers,
                representativeMode,
                alternateTeams,
                reboundEnabled,
                specialResourcesEnabled,
                specialResourcesMode,
                questionCount,
                timerSec,
              })
            }
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e2be5b] via-[#d9b24c] to-[#b88928] px-6 text-sm font-extrabold text-[#0e0c08] shadow-lg shadow-[#d9b24c]/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Iniciar Desafio Homens x Mulheres</span>
          </button>
        </div>
      </div>

      {/* Team Rosters */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Equipe Homens */}
        <div
          data-testid="roleta-mvw-roster-homens"
          className="rounded-2xl border border-sky-500/45 bg-[#0e1520] p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-sky-500/20 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">
                Equipe Azul
              </span>
              <h3 className="font-serif-display text-xl font-bold text-white">
                Homens <span className="text-sm font-normal text-sky-300 tabular-nums">({menMembers.length})</span>
              </h3>
            </div>
            <button
              type="button"
              onClick={handleResetTeams}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-[#0b1018] px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:border-sky-400"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Reorganizar</span>
            </button>
          </div>

          {menMembers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-sky-500/30 p-4 text-xs text-sky-200/75">
              Nenhum participante na equipe Homens. Adicione ou mova participantes para iniciar.
            </p>
          ) : (
            <div className="space-y-2">
              {menMembers.map((member) => (
                <div
                  key={member.id}
                  data-testid={`mvw-member-${member.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-[#0a1019] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#f7f2e7]">{member.name}</div>
                    {member.coupleName && (
                      <div className="truncate text-[11px] text-sky-200/65">Casal: {member.coupleName}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid={`mvw-move-${member.id}`}
                    onClick={() => handleMoveMember(member.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:border-rose-400"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>Mover para Mulheres</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Equipe Mulheres */}
        <div
          data-testid="roleta-mvw-roster-mulheres"
          className="rounded-2xl border border-rose-500/45 bg-[#1b0e16] p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-rose-500/20 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-300">
                Equipe Rosa
              </span>
              <h3 className="font-serif-display text-xl font-bold text-white">
                Mulheres <span className="text-sm font-normal text-rose-200 tabular-nums">({womenMembers.length})</span>
              </h3>
            </div>
          </div>

          {womenMembers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-rose-500/30 p-4 text-xs text-rose-200/75">
              Nenhum participante na equipe Mulheres. Adicione ou mova participantes para iniciar.
            </p>
          ) : (
            <div className="space-y-2">
              {womenMembers.map((member) => (
                <div
                  key={member.id}
                  data-testid={`mvw-member-${member.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-[#130a10] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#f7f2e7]">{member.name}</div>
                    {member.coupleName && (
                      <div className="truncate text-[11px] text-rose-200/65">Casal: {member.coupleName}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid={`mvw-move-${member.id}`}
                    onClick={() => handleMoveMember(member.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>Mover para Homens</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Guest Member + Challenge Options */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Quick Add Participant */}
        <div className="rounded-2xl border border-[#2c2416] bg-[#14110b] p-4 lg:col-span-5">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#d9b24c]">
            Adicionar Participante / Visitante
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newMemberName}
              onChange={(e) => setNewMemberName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddMember();
              }}
              placeholder="Nome do participante"
              className="min-w-[160px] flex-1 rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-sm text-[#f7f2e7] focus:border-[#d9b24c] focus:outline-none"
            />
            <select
              aria-label="Selecionar equipe do visitante"
              value={newMemberTeam}
              onChange={(e) => setNewMemberTeam(e.target.value as MenVsWomenTeamId)}
              className="rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs font-semibold text-[#f5dc8e]"
            >
              <option value="homens">Homens</option>
              <option value="mulheres">Mulheres</option>
            </select>
            <button
              type="button"
              onClick={handleAddMember}
              className="inline-flex items-center gap-1 rounded-xl border border-[#d9b24c]/60 bg-[#231b0e] px-3.5 py-2 text-xs font-bold text-[#f5dc8e] hover:bg-[#312512]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar</span>
            </button>
          </div>
        </div>

        {/* Challenge Settings */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#2c2416] bg-[#14110b] p-4 sm:grid-cols-2 lg:col-span-7">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#b9ae98]">
              Escolha do Representante
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setRepresentativeMode('auto')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  representativeMode === 'auto'
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Automático
              </button>
              <button
                type="button"
                onClick={() => setRepresentativeMode('manual')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  representativeMode === 'manual'
                    ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                    : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
                }`}
              >
                Manual
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="mvw-question-count"
                className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#b9ae98]"
              >
                Perguntas
              </label>
              <select
                id="mvw-question-count"
                aria-label="Quantidade de perguntas"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs font-semibold text-[#f7f2e7]"
              >
                <option value={6}>6 rodadas</option>
                <option value={8}>8 rodadas</option>
                <option value={10}>10 rodadas</option>
                <option value={12}>12 rodadas</option>
                <option value={16}>16 rodadas</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="mvw-timer-sec"
                className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#b9ae98]"
              >
                Tempo
              </label>
              <select
                id="mvw-timer-sec"
                aria-label="Tempo por pergunta"
                value={timerSec}
                onChange={(e) => setTimerSec(Number(e.target.value))}
                className="w-full rounded-xl border border-[#3a3020] bg-[#0e0c08] px-3 py-2 text-xs font-semibold text-[#f7f2e7]"
              >
                <option value={20}>20 segundos</option>
                <option value={30}>30 segundos</option>
                <option value={45}>45 segundos</option>
                <option value={60}>60 segundos</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAlternateTeams((v) => !v)}
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              alternateTeams
                ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Alternar Equipes na Roleta</span>
            </span>
            <span>{alternateTeams ? 'ON' : 'Aleatório'}</span>
          </button>

          <button
            type="button"
            onClick={() => setReboundEnabled((v) => !v)}
            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              reboundEnabled
                ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                : 'border-[#2c2416] bg-[#0e0c08] text-[#b9ae98]'
            }`}
          >
            <span>Direito de Resposta (Rebote)</span>
            <span>{reboundEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2c2416] bg-[#0e0c08] px-3 py-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setSpecialResourcesEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5dc8e]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d9b24c]" />
              <span>Recursos Especiais: {specialResourcesEnabled ? 'Ativados' : 'Desativados'}</span>
            </button>
            {specialResourcesEnabled && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSpecialResourcesMode('aleatorio')}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    specialResourcesMode === 'aleatorio'
                      ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                      : 'border-[#2c2416] text-[#b9ae98]'
                  }`}
                >
                  Aleatório
                </button>
                <button
                  type="button"
                  onClick={() => setSpecialResourcesMode('manual')}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    specialResourcesMode === 'manual'
                      ? 'border-[#d9b24c] bg-[#241c0f] text-[#f5dc8e]'
                      : 'border-[#2c2416] text-[#b9ae98]'
                  }`}
                >
                  Manual
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
