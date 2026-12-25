import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Copy,
  FileDown,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { ROLETA_MODALITY_BY_ID } from '../../data/roletaSeed';
import { RoletaActiveRound, RoletaCategory, RoletaSoundProfileId } from '../../types/roleta';
import { exportRoletaRoundPdf } from '../../utils/roletaPdfGenerator';
import { playCelebrationFanfare } from '../../utils/roletaSound';

interface RoletaCelebrationViewProps {
  round: RoletaActiveRound;
  categories: RoletaCategory[];
  groupName: string;
  soundProfileId?: RoletaSoundProfileId;
  soundVolume?: number;
  onStartNewRound: () => void;
  onOpenRanking: () => void;
  onBackToHub: () => void;
  onNotify: (message: string) => void;
}

const ENCOURAGING_VERSES = [
  {
    ref: 'Salmos 119:105',
    text: 'Lâmpada para os meus pés é a tua palavra e, luz para os meus caminhos.',
  },
  {
    ref: 'Colossenses 3:16',
    text: 'Habite, ricamente, em vós a palavra de Cristo; instruí-vos e aconselhai-vos mutuamente em toda a sabedoria.',
  },
  {
    ref: 'Eclesiastes 4:9',
    text: 'Melhor é serem dois do que um, porque têm melhor paga do seu trabalho.',
  },
  {
    ref: 'Josué 24:15',
    text: 'Eu e a minha casa serviremos ao SENHOR.',
  },
];

export const RoletaCelebrationView: React.FC<RoletaCelebrationViewProps> = ({
  round,
  categories,
  groupName,
  soundProfileId,
  soundVolume = 1,
  onStartNewRound,
  onOpenRanking,
  onBackToHub,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  const ranked = useMemo(() => {
    return [...round.participants]
      .map((p) => {
        const turns = round.turns.filter((t) => t.answeringParticipantId === p.id);
        const hits = turns.filter(
          (t) => t.outcome === 'correct' || t.outcome === 'passed_correct'
        ).length;
        const misses = turns.filter(
          (t) => t.outcome === 'wrong' || t.outcome === 'passed_wrong'
        ).length;
        const accuracy = turns.length > 0 ? Math.round((hits / turns.length) * 100) : 0;
        return {
          participant: p,
          points: round.scores[p.id] ?? 0,
          hits,
          misses,
          total: turns.length,
          accuracy,
        };
      })
      .sort((a, b) => b.points - a.points || b.hits - a.hits);
  }, [round]);

  const champion = useMemo(() => {
    if (round.battle?.championId) {
      return ranked.find((r) => r.participant.id === round.battle?.championId) ?? ranked[0];
    }
    return ranked[0];
  }, [ranked, round.battle]);

  const totalHits = round.turns.filter(
    (t) => t.outcome === 'correct' || t.outcome === 'passed_correct'
  ).length;
  const totalAccuracy =
    round.turns.length > 0 ? Math.round((totalHits / round.turns.length) * 100) : 0;

  const verse = useMemo(() => {
    const idx = round.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % ENCOURAGING_VERSES.length;
    return ENCOURAGING_VERSES[idx];
  }, [round.id]);

  // Celebratory fanfare + subtle gold confetti canvas
  useEffect(() => {
    playCelebrationFanfare(round.silentMode, soundProfileId, soundVolume);

    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth || 640;
    canvas.height = canvas.offsetHeight || 220;

    const colors = ['#f5dc8e', '#d9b24c', '#fff4d2', '#b88622', '#4ade80'];
    const particles = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      size: 4 + Math.random() * 5,
      speedY: 1.1 + Math.random() * 2.1,
      speedX: (Math.random() - 0.5) * 1.2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.1,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let frameId = 0;
    let frames = 0;
    const render = () => {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.speedX;
        p.rot += p.rotSpeed;
        if (p.y > canvas.height + 10) {
          p.y = -10;
          p.x = Math.random() * canvas.width;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, 1 - frames / 260);
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (frames < 260) {
        frameId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    frameId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(frameId);
  }, [round.silentMode, soundProfileId, soundVolume]);

  const formatDuration = (sec?: number): string | null => {
    if (!sec || sec <= 0) return null;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  };

  const mvw = round.menVsWomen?.enabled ? round.menVsWomen : null;
  const mvwWinner = useMemo(() => {
    if (!mvw) return null;
    if (mvw.tiebreakerWinner) return mvw.tiebreakerWinner;
    if (mvw.teamStats.homens.points > mvw.teamStats.mulheres.points) return 'homens';
    if (mvw.teamStats.mulheres.points > mvw.teamStats.homens.points) return 'mulheres';
    return 'empate';
  }, [mvw]);

  const handleCopyWhatsApp = async () => {
    const durationLabel = formatDuration(round.durationSeconds);
    const lines = [
      `*${groupName} · Roleta da Verdade*`,
      `Rodada: *${round.title}*`,
      `Modalidade: ${ROLETA_MODALITY_BY_ID[round.modalityId]?.name ?? round.modalityId}`,
      durationLabel ? `Duração: ${durationLabel}` : '',
      round.readingScopeLabel ? `Leitura: ${round.readingScopeLabel}` : '',
      '',
      mvw
        ? `*Placar Homens x Mulheres:*\n• Homens: *${mvw.teamStats.homens.points} pts* (${mvw.teamStats.homens.correct}/${mvw.teamStats.homens.answered} acertos)\n• Mulheres: *${mvw.teamStats.mulheres.points} pts* (${mvw.teamStats.mulheres.correct}/${mvw.teamStats.mulheres.answered} acertos)`
        : round.cooperative?.enabled
        ? `Meta Coletiva: *${round.cooperative.currentPoints}/${round.cooperative.targetPoints} pts* (${
            round.cooperative.goalAchieved ? 'Meta alcançada!' : 'Concluída'
          })`
        : `*Placar da Rodada:*\n${ranked
            .map(
              (r, i) =>
                `${i + 1}º ${r.participant.name}: *${r.points} pts* (${r.hits}/${r.total} acertos)`
            )
            .join('\n')}`,
      '',
      `Aproveitamento geral: ${totalAccuracy}% (${totalHits}/${round.turns.length} perguntas)`,
      `_"${verse.text}"_ (${verse.ref})`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify('Resumo da rodada copiado para enviar no WhatsApp.');
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      onNotify('Não foi possível copiar automaticamente.');
    }
  };

  return (
    <div className="space-y-5" data-testid="roleta-celebration-view">
      {/* Hero Celebratory Header */}
      <div className="relative overflow-hidden rounded-3xl border border-[#d9b24c]/55 bg-gradient-to-br from-[#1f180c] via-[#141009] to-[#1a140a] p-6 sm:p-8 text-center text-[#f8f3e6] shadow-2xl">
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#f5dc8e]/60 bg-gradient-to-b from-[#d9b24c] to-[#8a6116] text-[#141009] shadow-lg">
            {mvw || round.cooperative?.enabled ? (
              <Users className="h-8 w-8" />
            ) : (
              <Trophy className="h-8 w-8" />
            )}
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-[#d9b24c]">
            Rodada Concluída · {groupName}
            {formatDuration(round.durationSeconds) ? ` · ${formatDuration(round.durationSeconds)}` : ''}
          </p>

          {mvw ? (
            <>
              <h2 className="font-serif-display mt-2 text-3xl sm:text-4xl font-semibold text-[#f5dc8e]">
                {mvwWinner === 'homens'
                  ? 'Equipe Homens venceu em comunhão!'
                  : mvwWinner === 'mulheres'
                  ? 'Equipe Mulheres venceu em comunhão!'
                  : 'Empate abençoado em comunhão!'}
              </h2>
              <p className="mt-2 text-base text-[#e3d9c3]">
                Homens <strong className="text-sky-300 tabular-nums">{mvw.teamStats.homens.points} pts</strong> × Mulheres{' '}
                <strong className="text-rose-300 tabular-nums">{mvw.teamStats.mulheres.points} pts</strong> · Que a Palavra
                continue edificando cada lar!
              </p>
            </>
          ) : round.cooperative?.enabled ? (
            <>
              <h2 className="font-serif-display mt-2 text-3xl sm:text-4xl font-semibold text-[#f5dc8e]">
                {round.cooperative.goalAchieved
                  ? 'Meta Coletiva Alcançada!'
                  : 'Rodada Cooperativa Encerrada'}
              </h2>
              <p className="mt-2 text-base text-[#e3d9c3]">
                O grupo alcançou <strong className="text-[#f5dc8e]">{round.cooperative.currentPoints}</strong> de{' '}
                <strong>{round.cooperative.targetPoints}</strong> pontos juntos!
              </p>
            </>
          ) : (
            <>
              <h2 className="font-serif-display mt-2 text-3xl sm:text-4xl font-semibold text-[#f5dc8e]">
                {champion ? `Parabéns, ${champion.participant.name}!` : 'Parabéns a todos os casais!'}
              </h2>
              {champion && (
                <p className="mt-2 text-base text-[#e3d9c3]">
                  Destaque da rodada com <strong className="text-[#f5dc8e]">{champion.points} pontos</strong> e{' '}
                  <strong>{champion.accuracy}%</strong> de aproveitamento.
                </p>
              )}
            </>
          )}

          {round.syncToRanking && !mvw && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Pontuação integrada automaticamente ao Ranking Unificado do GP (sem duplicidade)
            </p>
          )}
        </div>
      </div>

      {/* Results Table & Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#4a3a14]/55 bg-[#12100b] p-5 text-[#f5efe0] lg:col-span-8">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-display text-lg font-semibold text-[#f5dc8e]">
              {mvw ? 'Placar Final · Homens x Mulheres' : 'Desempenho dos Participantes'}
            </h3>
            <span className="text-xs tabular-nums text-[#b5aa94]">
              {round.turns.length} pergunta(s) · {totalAccuracy}% de acerto geral
            </span>
          </div>

          {mvw ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2" data-testid="roleta-celebration-mvw">
              {(['homens', 'mulheres'] as const).map((teamId) => {
                const stats = mvw.teamStats[teamId];
                const members = teamId === 'homens' ? mvw.homens : mvw.mulheres;
                const label = teamId === 'homens' ? 'Equipe Homens' : 'Equipe Mulheres';
                const accuracy =
                  stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;
                const isWinner = mvwWinner === teamId;
                return (
                  <div
                    key={teamId}
                    className={`rounded-2xl border p-4 ${
                      teamId === 'homens'
                        ? 'border-sky-500/50 bg-sky-950/25'
                        : 'border-rose-500/50 bg-rose-950/25'
                    } ${isWinner ? 'ring-2 ring-[#d9b24c]/60' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold uppercase tracking-widest ${
                          teamId === 'homens' ? 'text-sky-300' : 'text-rose-300'
                        }`}
                      >
                        {label} {isWinner ? '· Campeã' : ''}
                      </span>
                      <span className="font-serif-display text-2xl font-bold tabular-nums text-[#f5dc8e]">
                        {stats.points} pts
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-[#0e0c08]/70 p-2">
                        <div className="text-[10px] uppercase text-[#a79c84]">Respondidas</div>
                        <div className="mt-0.5 font-bold tabular-nums text-[#f7f2e7]">
                          {stats.answered}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0e0c08]/70 p-2">
                        <div className="text-[10px] uppercase text-[#a79c84]">Acertos</div>
                        <div className="mt-0.5 font-bold tabular-nums text-emerald-300">
                          {stats.correct}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#0e0c08]/70 p-2">
                        <div className="text-[10px] uppercase text-[#a79c84]">Aproveit.</div>
                        <div className="mt-0.5 font-bold tabular-nums text-[#f5dc8e]">
                          {accuracy}%
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 text-[11px] text-[#c8bda6]">
                      Erros: <span className="tabular-nums text-rose-300">{stats.wrong}</span> ·{' '}
                      Integrantes: {members.map((m) => m.name).join(', ')}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2e2618] text-xs uppercase tracking-wider text-[#a79c84]">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Casal / Participante</th>
                    <th className="py-2 pr-3 text-right">Acertos</th>
                    <th className="py-2 pr-3 text-right">Erros</th>
                    <th className="py-2 pr-3 text-right">Aproveitamento</th>
                    <th className="py-2 text-right">Pontos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#241d12]">
                  {ranked.map((row, idx) => (
                    <tr key={row.participant.id} className="hover:bg-[#1a150d]">
                      <td className="py-3 pr-3 font-semibold tabular-nums text-[#d9b24c]">
                        {idx + 1}º
                      </td>
                      <td className="py-3 pr-3 font-medium text-[#f8f3e6]">
                        {row.participant.name}
                        {row.participant.isGuest && (
                          <span className="ml-2 text-[11px] text-[#a99d85]">(Convidado)</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right tabular-nums text-emerald-300">{row.hits}</td>
                      <td className="py-3 pr-3 text-right tabular-nums text-rose-300">{row.misses}</td>
                      <td className="py-3 pr-3 text-right tabular-nums text-[#c8bfa8]">{row.accuracy}%</td>
                      <td className="py-3 text-right font-bold tabular-nums text-[#f5dc8e]">
                        {row.points} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Encouraging Verse & Actions */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#4a3a14]/55 bg-[#12100b] p-5 text-[#f5efe0] lg:col-span-4">
          <div className="rounded-xl border border-[#d9b24c]/30 bg-[#1a150c] p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#d9b24c]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Palavra de Edificação</span>
            </div>
            <p className="mt-2.5 font-serif-display text-base italic leading-relaxed text-[#f8f3e6]">
              “{verse.text}”
            </p>
            <p className="mt-2 text-xs font-semibold text-[#d9b24c]">{verse.ref}</p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900/45"
            >
              <Copy className="h-4 w-4" />
              {copied ? 'Resumo copiado!' : 'Copiar resumo para WhatsApp'}
            </button>

            <button
              type="button"
              onClick={() => exportRoletaRoundPdf(round, categories, groupName)}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#4a3a14] bg-[#1a150e] px-4 text-xs font-semibold text-[#f5dc8e] transition hover:border-[#d9b24c]"
            >
              <FileDown className="h-4 w-4" />
              Exportar Relatório em PDF
            </button>

            <button
              type="button"
              onClick={onOpenRanking}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#d9b24c]/45 bg-[#231b0e] px-4 text-xs font-semibold text-[#f5dc8e] transition hover:bg-[#302410]"
            >
              <Award className="h-4 w-4" />
              Ver Ranking Unificado do GP
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onBackToHub}
                className="min-h-[42px] rounded-xl border border-[#3a3020] bg-[#17130c] px-3 text-xs font-semibold text-[#c8bfa8] hover:text-white"
              >
                Painel Inicial
              </button>
              <button
                type="button"
                onClick={onStartNewRound}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#d9b24c] to-[#b88924] px-3 text-xs font-bold text-[#120f09] hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Nova Rodada
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
