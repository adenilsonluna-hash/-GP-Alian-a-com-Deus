import { FormEvent, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Dices,
  History,
  KeyRound,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  AppSettings,
  CalendarPublishHistoryEntry,
  LeadershipConfig,
  LoyaltyConfig,
} from '../../types/calendar';
import { RoletaBibleVersion, RoletaSettings } from '../../types/roleta';
import {
  PublishAuthStatusResponse,
  changePublishAuthPassword,
  fetchPublishAuthStatus,
  setupPublishAuthPassword,
} from '../../utils/publishAuthClient';
import {
  ROLETA_UPDATED_EVENT,
  loadRoletaSettings,
  saveRoletaSettings,
} from '../../utils/roletaStorage';

interface GuideCentralizedAdminSectionsProps {
  settings: AppSettings;
  publishHistory: CalendarPublishHistoryEntry[];
  loyaltyConfig: LoyaltyConfig;
  leadership: LeadershipConfig;
  currentGuideName: string;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onUpdateLeadership: (next: LeadershipConfig) => void;
  onNotify?: (message: string) => void;
}

const BIBLE_VERSIONS: RoletaBibleVersion[] = ['ARA', 'ARC', 'NVI', 'NAA', 'NVT', 'ACF'];

export function GuideCentralizedAdminSections({
  settings,
  publishHistory,
  loyaltyConfig,
  leadership,
  currentGuideName,
  onUpdateSettings,
  onUpdateLoyaltyConfig,
  onUpdateLeadership,
  onNotify,
}: GuideCentralizedAdminSectionsProps) {
  // 1. Server-side Calendar Publish Password management
  const [authStatus, setAuthStatus] = useState<PublishAuthStatusResponse | null>(null);
  const [passMode, setPassMode] = useState<'current' | 'recovery'>('current');
  const [currentPass, setCurrentPass] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [newRecovery, setNewRecovery] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetchPublishAuthStatus()
      .then(setAuthStatus)
      .catch(() => {
        // Non-blocking
      });
  }, []);

  // 2. Loyalty / Attendance Criteria local draft
  const [loyaltyDraft, setLoyaltyDraft] = useState<LoyaltyConfig>(loyaltyConfig);
  const [newBonusLabel, setNewBonusLabel] = useState('');
  const [newBonusPts, setNewBonusPts] = useState(1);

  useEffect(() => {
    setLoyaltyDraft(loyaltyConfig);
  }, [loyaltyConfig]);

  // 3. Centralized Roleta da Verdade settings
  const [roletaSettings, setRoletaSettings] = useState<RoletaSettings>(() => loadRoletaSettings());
  const [roletaSaved, setRoletaSaved] = useState(false);

  useEffect(() => {
    const sync = () => setRoletaSettings(loadRoletaSettings());
    window.addEventListener(ROLETA_UPDATED_EVENT, sync);
    return () => window.removeEventListener(ROLETA_UPDATED_EVENT, sync);
  }, []);

  // 4. Biblical Projects (Reading 365 start date)
  const [readingStartDate, setReadingStartDate] = useState(settings.readingStartDate);
  useEffect(() => {
    setReadingStartDate(settings.readingStartDate);
  }, [settings.readingStartDate]);

  const handleSavePublishPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass.trim().length < 6) {
      setPassMsg({ type: 'err', text: 'A nova senha deve ter pelo menos 6 caracteres.' });
      return;
    }
    if (newPass !== confirmPass) {
      setPassMsg({ type: 'err', text: 'A confirmação da nova senha não confere.' });
      return;
    }

    setPassBusy(true);
    try {
      if (!authStatus?.configured) {
        const res = await setupPublishAuthPassword({
          password: newPass,
          recoveryPhrase: newRecovery.trim() || undefined,
          updatedBy: currentGuideName || 'Guia',
        });
        if (!res.ok) {
          setPassMsg({ type: 'err', text: res.error || 'Erro ao cadastrar senha.' });
          return;
        }
        if (res.status) setAuthStatus(res.status);
        setPassMsg({
          type: 'ok',
          text: 'Senha exclusiva de publicação cadastrada com segurança no servidor.',
        });
      } else {
        const res = await changePublishAuthPassword({
          currentPassword: passMode === 'current' ? currentPass : undefined,
          recoveryPhrase: passMode === 'recovery' ? recoveryInput : undefined,
          newPassword: newPass,
          newRecoveryPhrase: newRecovery.trim() || undefined,
          updatedBy: currentGuideName || 'Guia',
        });
        if (!res.ok) {
          setPassMsg({ type: 'err', text: res.error || 'Não foi possível alterar a senha.' });
          return;
        }
        if (res.status) setAuthStatus(res.status);
        setPassMsg({
          type: 'ok',
          text: 'Senha exclusiva de publicação atualizada com sucesso.',
        });
      }
      setCurrentPass('');
      setRecoveryInput('');
      setNewPass('');
      setConfirmPass('');
      setNewRecovery('');
      onNotify?.('Senha de publicação do calendário atualizada.');
    } finally {
      setPassBusy(false);
    }
  };

  const handleSaveLoyalty = (e: FormEvent) => {
    e.preventDefault();
    onUpdateLoyaltyConfig(loyaltyDraft);
    onNotify?.('Parâmetros de frequência e critérios de pontuação atualizados.');
  };

  const handleAddBonusItem = () => {
    const clean = newBonusLabel.trim();
    if (!clean) return;
    const next: LoyaltyConfig = {
      ...loyaltyDraft,
      bonusItems: [
        ...loyaltyDraft.bonusItems,
        {
          id: `bonus-${Date.now()}`,
          label: clean,
          points: Math.max(1, newBonusPts),
          active: true,
        },
      ],
    };
    setLoyaltyDraft(next);
    setNewBonusLabel('');
    setNewBonusPts(1);
  };

  const handleSaveRoletaSettings = (e: FormEvent) => {
    e.preventDefault();
    saveRoletaSettings(roletaSettings);
    setRoletaSaved(true);
    window.setTimeout(() => setRoletaSaved(false), 2400);
    onNotify?.('Configurações da Roleta da Verdade sincronizadas.');
  };

  const handleSaveReadingStartDate = () => {
    if (!readingStartDate) return;
    onUpdateSettings({
      ...settings,
      readingStartDate,
    });
    onNotify?.('Data de início da Leitura Bíblica 365 Dias atualizada.');
  };

  const toggleApprenticePerm = (key: keyof LeadershipConfig['apprenticePermissions']) => {
    onUpdateLeadership({
      ...leadership,
      apprenticePermissions: {
        ...leadership.apprenticePermissions,
        [key]: !leadership.apprenticePermissions[key],
      },
    });
    onNotify?.('Permissões da liderança atualizadas.');
  };

  return (
    <div className="space-y-5" data-testid="guide-centralized-admin-sections">
      {/* A. Segurança de Publicação do Calendário & Histórico */}
      <section
        aria-label="Segurança de publicação do calendário e histórico"
        data-testid="guide-publish-security-card"
        className="rounded-xl border border-[#d6c39a] bg-white p-5 dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
            <div>
              <h4 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                Senha Exclusiva de Publicação e Histórico do Calendário
              </h4>
              <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                Proteção exclusiva validada no servidor para autorizar o botão{' '}
                <strong>Aplicar Planejamento no Calendário</strong>.
              </p>
            </div>
          </div>

          <span
            data-testid="guide-publish-auth-status-badge"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
              authStatus?.configured
                ? 'border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                : 'border-amber-500/40 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {authStatus?.configured
                ? authStatus.source === 'env'
                  ? 'Protegida via variável de ambiente'
                  : 'Senha exclusiva configurada'
                : 'Aguardando cadastro inicial'}
            </span>
          </span>
        </div>

        {authStatus?.source === 'env' ? (
          <p className="mt-3 rounded-lg border border-[#e6dcc6] bg-[#faf7f0] px-3.5 py-2.5 text-xs text-[#5a5143] dark:border-[#2c220f] dark:bg-black dark:text-[#c8bfa8]">
            A senha exclusiva está sendo gerenciada pela variável segura do servidor{' '}
            <code className="font-mono">GUIDE_PUBLISH_PASSWORD</code>. Para alterá-la, atualize o
            segredo nas configurações de ambiente do projeto.
          </p>
        ) : (
          <form onSubmit={handleSavePublishPassword} className="mt-4 space-y-3">
            {authStatus?.configured && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPassMode('current')}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                    passMode === 'current'
                      ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                      : 'border-[#d6c39a] bg-white text-[#5a5143] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]'
                  }`}
                >
                  Alterar com senha atual
                </button>
                {authStatus.hasRecoveryPhrase && (
                  <button
                    type="button"
                    onClick={() => setPassMode('recovery')}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                      passMode === 'recovery'
                        ? 'border-[#9a6f18] bg-[#9a6f18] text-white dark:border-[#d9b24c] dark:bg-[#d9b24c] dark:text-black'
                        : 'border-[#d6c39a] bg-white text-[#5a5143] dark:border-[#3e3115] dark:bg-black dark:text-[#c8bfa8]'
                    }`}
                  >
                    Recuperar com frase de segurança
                  </button>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {authStatus?.configured && passMode === 'current' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                    Senha atual
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              )}

              {authStatus?.configured && passMode === 'recovery' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                    Frase de recuperação
                  </label>
                  <input
                    type="text"
                    value={recoveryInput}
                    onChange={(e) => setRecoveryInput(e.target.value)}
                    className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Nova senha exclusiva
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Mín. 6 caracteres"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Confirmar nova senha
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                  Frase de recuperação (opcional)
                </label>
                <input
                  type="text"
                  value={newRecovery}
                  onChange={(e) => setNewRecovery(e.target.value)}
                  placeholder="Para redefinição segura"
                  className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
                />
              </div>
            </div>

            {passMsg && (
              <p
                className={`text-xs font-semibold ${
                  passMsg.type === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {passMsg.text}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passBusy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] disabled:opacity-50 dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {authStatus?.configured ? 'Atualizar senha de publicação' : 'Cadastrar senha de publicação'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Publication History List */}
        <div className="mt-4 border-t border-[#efe6d2] pt-4 dark:border-[#241c0c]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
            <History className="h-3.5 w-3.5" />
            <span>Histórico de publicações no Calendário ({publishHistory.length})</span>
          </div>
          {publishHistory.length === 0 ? (
            <p className="mt-2 text-xs text-[#6b5f4d] dark:text-[#a69d88]">
              Nenhuma publicação registrada ainda. Cada aplicação do planejamento ficará registrada
              aqui com data, horário, responsável e resumo das alterações.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {publishHistory.slice(0, 6).map((entry) => (
                <li
                  key={entry.id}
                  data-testid={`publish-history-item-${entry.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/70 px-3 py-2 text-xs dark:border-[#2b220f] dark:bg-black/60"
                >
                  <div>
                    <p className="font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                      {entry.periodLabel} · por {entry.publishedBy}
                    </p>
                    <p className="text-[11px] text-[#6b5f4d] dark:text-[#b5ac96]">
                      +{entry.addedCount} novas · {entry.modifiedCount} alteradas ·{' '}
                      {entry.removedCount} removidas
                      {entry.protectedCompletedCount > 0
                        ? ` · ${entry.protectedCompletedCount} realizada(s) protegida(s)`
                        : ''}
                    </p>
                  </div>
                  <span className="text-[11px] tabular-nums text-[#6b5f4d] dark:text-[#a69d88]">
                    {new Date(entry.publishedAt).toLocaleString('pt-BR')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* B. Parâmetros de Frequência e Critérios de Pontuação */}
      <section
        aria-label="Parâmetros de frequência e pontuação"
        data-testid="guide-loyalty-config-card"
        className="rounded-xl border border-[#d6c39a] bg-white p-5 dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <div className="flex items-start gap-2.5">
          <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
          <div>
            <h4 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Parâmetros de Frequência e Acompanhamento
            </h4>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Configure pesos de presença, presença parcial, convidados confirmados e bonificações
              extras utilizados nos relatórios e na aba Frequência.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveLoyalty} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#e6dcc6] bg-[#faf7f0]/60 p-3 dark:border-[#2c220f] dark:bg-black/60">
              <label className="flex items-center justify-between text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                <span>Presença completa</span>
                <input
                  type="checkbox"
                  checked={loyaltyDraft.countPresence !== false}
                  onChange={(e) =>
                    setLoyaltyDraft({ ...loyaltyDraft, countPresence: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#9a6f18]"
                />
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={loyaltyDraft.presencePoints}
                onChange={(e) =>
                  setLoyaltyDraft({
                    ...loyaltyDraft,
                    presencePoints: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-2 min-h-[34px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            <div className="rounded-lg border border-[#e6dcc6] bg-[#faf7f0]/60 p-3 dark:border-[#2c220f] dark:bg-black/60">
              <label className="flex items-center justify-between text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                <span>Presença parcial</span>
                <input
                  type="checkbox"
                  checked={loyaltyDraft.countPartial !== false}
                  onChange={(e) =>
                    setLoyaltyDraft({ ...loyaltyDraft, countPartial: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#9a6f18]"
                />
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={loyaltyDraft.partialPresencePoints}
                onChange={(e) =>
                  setLoyaltyDraft({
                    ...loyaltyDraft,
                    partialPresencePoints: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-2 min-h-[34px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            <div className="rounded-lg border border-[#e6dcc6] bg-[#faf7f0]/60 p-3 dark:border-[#2c220f] dark:bg-black/60">
              <label className="flex items-center justify-between text-xs font-semibold text-[#1e1b14] dark:text-[#f5efe0]">
                <span>Convidado confirmado</span>
                <input
                  type="checkbox"
                  checked={loyaltyDraft.countGuests !== false}
                  onChange={(e) =>
                    setLoyaltyDraft({ ...loyaltyDraft, countGuests: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#9a6f18]"
                />
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={loyaltyDraft.guestPoints}
                onChange={(e) =>
                  setLoyaltyDraft({
                    ...loyaltyDraft,
                    guestPoints: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-2 min-h-[34px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>
          </div>

          {/* Bonus Items */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#7a540e] dark:text-[#f5dc8e]">
              Itens extras de participação ({loyaltyDraft.bonusItems.length})
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {loyaltyDraft.bonusItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/50 px-3 py-2 text-xs dark:border-[#2b220f] dark:bg-black/50"
                >
                  <label className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) =>
                        setLoyaltyDraft({
                          ...loyaltyDraft,
                          bonusItems: loyaltyDraft.bonusItems.map((b) =>
                            b.id === item.id ? { ...b, active: e.target.checked } : b
                          ),
                        })
                      }
                      className="h-4 w-4 accent-[#9a6f18]"
                    />
                    <span className="truncate font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                      {item.label}
                    </span>
                  </label>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-semibold tabular-nums text-[#7a540e] dark:text-[#d9b24c]">
                      +{item.points} pt
                    </span>
                    <button
                      type="button"
                      aria-label={`Remover ${item.label}`}
                      onClick={() =>
                        setLoyaltyDraft({
                          ...loyaltyDraft,
                          bonusItems: loyaltyDraft.bonusItems.filter((b) => b.id !== item.id),
                        })
                      }
                      className="rounded p-1 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={newBonusLabel}
                onChange={(e) => setNewBonusLabel(e.target.value)}
                placeholder="Novo item (ex.: Anfitrião, Leitura em dia...)"
                className="min-h-[36px] flex-1 rounded-lg border border-[#d6c39a] bg-white px-3 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={newBonusPts}
                onChange={(e) => setNewBonusPts(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[36px] w-20 rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <button
                type="button"
                onClick={handleAddBonusItem}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-3 text-xs font-semibold text-[#7a540e] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Incluir</span>
              </button>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar parâmetros de frequência</span>
            </button>
          </div>
        </form>
      </section>

      {/* C. Configurações da Roleta da Verdade (Centralizadas) */}
      <section
        aria-label="Configurações centralizadas da Roleta da Verdade"
        data-testid="guide-roleta-config-card"
        className="rounded-xl border border-[#d6c39a] bg-white p-5 dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <div className="flex items-start gap-2.5">
          <Dices className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
          <div>
            <h4 className="font-serif-display text-lg font-bold text-[#7a540e] dark:text-[#f5dc8e]">
              Configurações da Roleta da Verdade
            </h4>
            <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
              Centralize aqui versão bíblica padrão, tempo, quantidade de perguntas, pontuação,
              recursos especiais e sincronização automática com os relatórios do grupo.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveRoletaSettings} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                Versão bíblica padrão
              </label>
              <select
                value={roletaSettings.defaultBibleVersion}
                onChange={(e) =>
                  setRoletaSettings({
                    ...roletaSettings,
                    defaultBibleVersion: e.target.value as RoletaBibleVersion,
                  })
                }
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                {BIBLE_VERSIONS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                Tempo padrão (segundos)
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={roletaSettings.defaultTimerSec}
                onChange={(e) =>
                  setRoletaSettings({
                    ...roletaSettings,
                    defaultTimerSec: Math.max(10, Number(e.target.value) || 45),
                  })
                }
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                Perguntas por rodada
              </label>
              <input
                type="number"
                min={3}
                max={40}
                value={roletaSettings.defaultQuestionCount}
                onChange={(e) =>
                  setRoletaSettings({
                    ...roletaSettings,
                    defaultQuestionCount: Math.max(3, Number(e.target.value) || 10),
                  })
                }
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-3 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#1e1b14] dark:text-[#f5efe0]">
                Ordem de participação
              </label>
              <select
                value={roletaSettings.participationOrder}
                onChange={(e) =>
                  setRoletaSettings({
                    ...roletaSettings,
                    participationOrder: e.target.value as 'sorteio' | 'sequencia',
                  })
                }
                className="min-h-[38px] w-full rounded-lg border border-[#d6c39a] bg-white px-2.5 text-xs text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              >
                <option value="sorteio">Sorteio equilibrado</option>
                <option value="sequencia">Sequência de cadastro</option>
              </select>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs text-[#1e1b14] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#f5efe0]">
              <input
                type="checkbox"
                checked={roletaSettings.scoringEnabled}
                onChange={(e) =>
                  setRoletaSettings({ ...roletaSettings, scoringEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#9a6f18]"
              />
              <span>Pontuação ativa</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs text-[#1e1b14] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#f5efe0]">
              <input
                type="checkbox"
                checked={roletaSettings.timerEnabled}
                onChange={(e) =>
                  setRoletaSettings({ ...roletaSettings, timerEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#9a6f18]"
              />
              <span>Cronômetro ativo</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs text-[#1e1b14] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#f5efe0]">
              <input
                type="checkbox"
                checked={Boolean(roletaSettings.specialResourcesEnabled)}
                onChange={(e) =>
                  setRoletaSettings({
                    ...roletaSettings,
                    specialResourcesEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#9a6f18]"
              />
              <span>Recursos especiais</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs text-[#1e1b14] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#f5efe0]">
              <input
                type="checkbox"
                checked={roletaSettings.autoSyncToRanking}
                onChange={(e) =>
                  setRoletaSettings({ ...roletaSettings, autoSyncToRanking: e.target.checked })
                }
                className="h-4 w-4 accent-[#9a6f18]"
              />
              <span>Sincronizar com relatórios</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#efe6d2] pt-3 dark:border-[#241c0c]">
            {roletaSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" />
                <span>Salvo</span>
              </span>
            )}
            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#9a6f18] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#7a540e] dark:bg-[#d9b24c] dark:text-black dark:hover:bg-[#f2d98c]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar configurações da Roleta</span>
            </button>
          </div>
        </form>
      </section>

      {/* D. Projetos Bíblicos & Permissões da Liderança */}
      <section
        aria-label="Projetos bíblicos e permissões da liderança"
        data-testid="guide-projects-leadership-card"
        className="rounded-xl border border-[#d6c39a] bg-white p-5 dark:border-[#4a3a14] dark:bg-[#080808]"
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="flex items-start gap-2">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
              <div>
                <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Projeto Leitura Bíblica 365 Dias
                </h4>
                <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Defina a data de início do Dia 1 do plano cronológico de leitura do grupo.
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={readingStartDate}
                onChange={(e) => setReadingStartDate(e.target.value)}
                className="min-h-[38px] rounded-lg border border-[#d6c39a] bg-white px-3 text-xs tabular-nums text-[#1e1b14] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5efe0]"
              />
              <button
                type="button"
                onClick={handleSaveReadingStartDate}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#d6c39a] bg-[#faf6ee] px-3.5 text-xs font-semibold text-[#7a540e] hover:border-[#9a6f18] dark:border-[#4a3a14] dark:bg-black dark:text-[#f5dc8e]"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Atualizar início da leitura</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-start gap-2">
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6f18] dark:text-[#d9b24c]" />
              <div>
                <h4 className="font-serif-display text-base font-bold text-[#7a540e] dark:text-[#f5dc8e]">
                  Permissões do Aprendiz / Liderança
                </h4>
                <p className="mt-0.5 text-xs text-[#6b5f4d] dark:text-[#c8bfa8]">
                  Controle o que a liderança auxiliar pode operar no dia a dia do grupo.
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { key: 'canPlanMeetings', label: 'Planejar reuniões (rascunho)' },
                { key: 'canTakeAttendance', label: 'Lançar presença / chamada' },
                { key: 'canPlanActions', label: 'Ações pastorais do grupo' },
                { key: 'canAccessCare', label: 'Acompanhamento de cuidado' },
              ].map((perm) => (
                <label
                  key={perm.key}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#efe6d2] bg-[#faf7f0]/60 px-3 py-2 text-xs text-[#1e1b14] dark:border-[#2b220f] dark:bg-black/60 dark:text-[#f5efe0]"
                >
                  <input
                    type="checkbox"
                    checked={
                      leadership.apprenticePermissions[
                        perm.key as keyof LeadershipConfig['apprenticePermissions']
                      ]
                    }
                    onChange={() =>
                      toggleApprenticePerm(
                        perm.key as keyof LeadershipConfig['apprenticePermissions']
                      )
                    }
                    className="h-4 w-4 accent-[#9a6f18]"
                  />
                  <span>{perm.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
