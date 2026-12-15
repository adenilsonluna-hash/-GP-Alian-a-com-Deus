import { FormEvent, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { LoyaltyConfig } from '../types/calendar';
import {
  PUNCTUALITY_BONUS_ID,
  getPunctualityRule,
  updatePunctualityRule,
} from '../utils/loyaltyMath';

interface PresenceScoringPanelProps {
  loyaltyConfig: LoyaltyConfig;
  onUpdateLoyaltyConfig: (next: LoyaltyConfig) => void;
  onAddLoyaltyRule: (input: { label: string; points: number; description?: string }) => void;
  onClose: () => void;
}

export function PresenceScoringPanel({
  loyaltyConfig,
  onUpdateLoyaltyConfig,
  onAddLoyaltyRule,
  onClose,
}: PresenceScoringPanelProps) {
  const [ruleLabel, setRuleLabel] = useState('');
  const [rulePoints, setRulePoints] = useState(1);
  const [ruleError, setRuleError] = useState('');

  const countPresence = loyaltyConfig.countPresence !== false;
  const countPartial = loyaltyConfig.countPartial !== false;
  const countGuests = loyaltyConfig.countGuests !== false;

  const punctualityRule = useMemo(
    () => getPunctualityRule(loyaltyConfig),
    [loyaltyConfig]
  );

  const otherBonusItems = useMemo(
    () =>
      loyaltyConfig.bonusItems.filter(
        (item) =>
          item.id !== PUNCTUALITY_BONUS_ID &&
          item.label.trim().toLowerCase() !== 'pontualidade'
      ),
    [loyaltyConfig.bonusItems]
  );

  const handleAddRuleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = ruleLabel.trim();
    if (trimmed.length < 2) {
      setRuleError('Informe o nome do item.');
      return;
    }
    onAddLoyaltyRule({
      label: trimmed,
      points: rulePoints,
    });
    setRuleLabel('');
    setRulePoints(1);
    setRuleError('');
  };

  return (
    <div
      aria-label="Configurar o que conta pontos"
      data-testid="scoring-config-panel"
      className="mt-3 rounded-xl border border-[#d9b24c]/45 bg-black p-3.5"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5">
        <p className="text-xs font-semibold text-[#f5dc8e]">
          Regras de Pontuação · Presença, Visitantes, Pontualidade e Extras
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar configuração de pontos"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#3a2d10] text-[#c8bfa8] hover:border-[#d9b24c] hover:text-[#f5dc8e]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Row 1: 4 Core Weights */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2c220d] bg-black px-2.5 py-2">
          <label
            htmlFor="toggle-count-presence"
            className="flex cursor-pointer items-center gap-2 text-xs text-[#f5efe0]"
          >
            <input
              id="toggle-count-presence"
              type="checkbox"
              checked={countPresence}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  countPresence: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 accent-[#d9b24c]"
            />
            <span>Presença</span>
          </label>
          <div className="flex items-center gap-1">
            <label htmlFor="rule-presence-pts" className="sr-only">
              Pontos por presença
            </label>
            <input
              id="rule-presence-pts"
              type="number"
              min={0}
              max={20}
              disabled={!countPresence}
              value={loyaltyConfig.presencePoints}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  presencePoints: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="h-7 w-12 rounded border border-[#3a2d10] bg-black px-1.5 text-right text-xs text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
            />
            <span className="text-[11px] text-[#a69d88]">pts</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2c220d] bg-black px-2.5 py-2">
          <label
            htmlFor="toggle-count-partial"
            className="flex cursor-pointer items-center gap-2 text-xs text-[#f5efe0]"
          >
            <input
              id="toggle-count-partial"
              type="checkbox"
              checked={countPartial}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  countPartial: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 accent-[#d9b24c]"
            />
            <span>Just./Parcial</span>
          </label>
          <div className="flex items-center gap-1">
            <label htmlFor="rule-partial-pts" className="sr-only">
              Pontos por presença parcial
            </label>
            <input
              id="rule-partial-pts"
              type="number"
              min={0}
              max={20}
              disabled={!countPartial}
              value={loyaltyConfig.partialPresencePoints}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  partialPresencePoints: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="h-7 w-12 rounded border border-[#3a2d10] bg-black px-1.5 text-right text-xs text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
            />
            <span className="text-[11px] text-[#a69d88]">pts</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2c220d] bg-black px-2.5 py-2">
          <label
            htmlFor="toggle-count-guests"
            className="flex cursor-pointer items-center gap-2 text-xs text-[#f5efe0]"
          >
            <input
              id="toggle-count-guests"
              type="checkbox"
              checked={countGuests}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  countGuests: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 accent-[#d9b24c]"
            />
            <span>Visitante</span>
          </label>
          <div className="flex items-center gap-1">
            <label htmlFor="rule-guest-pts" className="sr-only">
              Pontos por convidado
            </label>
            <input
              id="rule-guest-pts"
              type="number"
              min={0}
              max={20}
              disabled={!countGuests}
              value={loyaltyConfig.guestPoints}
              onChange={(e) =>
                onUpdateLoyaltyConfig({
                  ...loyaltyConfig,
                  guestPoints: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="h-7 w-12 rounded border border-[#3a2d10] bg-black px-1.5 text-right text-xs text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
            />
            <span className="text-[11px] text-[#a69d88]">pts</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#2c220d] bg-black px-2.5 py-2">
          <label
            htmlFor="toggle-count-punctuality"
            className="flex cursor-pointer items-center gap-2 text-xs text-[#f5efe0]"
          >
            <input
              id="toggle-count-punctuality"
              type="checkbox"
              checked={punctualityRule.active}
              onChange={(e) =>
                onUpdateLoyaltyConfig(
                  updatePunctualityRule(loyaltyConfig, { active: e.target.checked })
                )
              }
              className="h-3.5 w-3.5 accent-[#d9b24c]"
            />
            <span>Pontualidade</span>
          </label>
          <div className="flex items-center gap-1">
            <label htmlFor="rule-punctuality-pts" className="sr-only">
              Pontos por pontualidade
            </label>
            <input
              id="rule-punctuality-pts"
              type="number"
              min={0}
              max={20}
              disabled={!punctualityRule.active}
              value={punctualityRule.points}
              onChange={(e) =>
                onUpdateLoyaltyConfig(
                  updatePunctualityRule(loyaltyConfig, {
                    points: Math.max(0, Number(e.target.value) || 0),
                  })
                )
              }
              className="h-7 w-12 rounded border border-[#3a2d10] bg-black px-1.5 text-right text-xs text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none disabled:opacity-40"
            />
            <span className="text-[11px] text-[#a69d88]">pts</span>
          </div>
        </div>
      </div>

      {/* Row 2: Custom Bonus Items + Quick Add */}
      <div className="mt-2.5 flex flex-col gap-2 border-t border-[#241c0b] pt-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {otherBonusItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c220d] bg-black px-2 py-1 text-[11px]"
            >
              <input
                type="checkbox"
                aria-label={`Ativar ${item.label}`}
                checked={item.active}
                onChange={() =>
                  onUpdateLoyaltyConfig({
                    ...loyaltyConfig,
                    bonusItems: loyaltyConfig.bonusItems.map((b) =>
                      b.id === item.id ? { ...b, active: !b.active } : b
                    ),
                  })
                }
                className="h-3.5 w-3.5 accent-[#d9b24c]"
              />
              <span className={item.active ? 'text-[#f5efe0]' : 'text-[#a69d88] line-through'}>
                {item.label}
              </span>
              <span className="font-semibold text-[#ffc069] tabular-nums">+{item.points}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateLoyaltyConfig({
                    ...loyaltyConfig,
                    bonusItems: loyaltyConfig.bonusItems.filter((b) => b.id !== item.id),
                  })
                }
                aria-label={`Excluir item ${item.label}`}
                className="text-[#a69d88] hover:text-[#ffc069]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddRuleSubmit} className="flex shrink-0 items-center gap-1.5">
          <label htmlFor="new-rule-label" className="sr-only">
            Nome do novo item de pontuação
          </label>
          <input
            id="new-rule-label"
            type="text"
            value={ruleLabel}
            onChange={(e) => {
              setRuleLabel(e.target.value);
              if (ruleError) setRuleError('');
            }}
            placeholder="Novo bônus..."
            className="h-8 w-36 rounded-lg border border-[#3a2d10] bg-black px-2.5 text-xs text-[#f5efe0] placeholder:text-[#a69d88] focus:border-[#d9b24c] focus:outline-none"
          />
          <label htmlFor="new-rule-points" className="sr-only">
            Pontos do item
          </label>
          <input
            id="new-rule-points"
            type="number"
            min={1}
            max={20}
            value={rulePoints}
            onChange={(e) => setRulePoints(Math.max(1, Number(e.target.value) || 1))}
            className="h-8 w-12 rounded-lg border border-[#3a2d10] bg-black px-1.5 text-right text-xs text-[#f5dc8e] tabular-nums focus:border-[#d9b24c] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#d9b24c] px-2.5 text-xs font-semibold text-black hover:bg-[#f2d98c]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Adicionar</span>
          </button>
        </form>
      </div>
      {ruleError && (
        <p role="alert" className="mt-1 text-[11px] text-[#ffc069]">
          {ruleError}
        </p>
      )}
    </div>
  );
}
