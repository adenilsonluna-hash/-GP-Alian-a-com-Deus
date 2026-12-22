import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { WheelSector } from '../../utils/roletaEngine';
import { playWheelLand, playWheelTick } from '../../utils/roletaSound';

interface RoletaWheelProps {
  sectors: WheelSector[];
  isSpinning: boolean;
  spinNonce: number;
  targetSectorIndex: number | null;
  onSpinClick: () => void;
  onSpinComplete?: () => void;
  disabled?: boolean;
  silentMode?: boolean;
  size?: 'md' | 'lg';
  ctaLabel?: string;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeSectorPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export const RoletaWheel: React.FC<RoletaWheelProps> = ({
  sectors,
  isSpinning,
  spinNonce,
  targetSectorIndex,
  onSpinClick,
  onSpinComplete,
  disabled = false,
  silentMode = false,
  size = 'md',
  ctaLabel = 'Girar',
}) => {
  const [rotationDeg, setRotationDeg] = useState(0);
  const rotationRef = useRef(0);
  const onSpinCompleteRef = useRef(onSpinComplete);
  onSpinCompleteRef.current = onSpinComplete;

  const safeSectors: WheelSector[] =
    sectors.length > 0
      ? sectors
      : [
          {
            id: 'empty-1',
            label: 'Sem perguntas disponíveis',
            shortLabel: 'Sem perguntas',
            color: '#524938',
            kind: 'category',
            weight: 1,
            availableQuestionsCount: 0,
          },
        ];

  const count = safeSectors.length;
  const sliceAngle = 360 / count;

  useEffect(() => {
    if (!isSpinning || targetSectorIndex === null || count === 0) return;

    // Align target sector center with top pointer (0 deg)
    const sectorCenterAngle = targetSectorIndex * sliceAngle + sliceAngle / 2;
    // Small inner offset within sector so landing feels organic while staying clearly inside
    const jitter = (Math.random() - 0.5) * Math.min(sliceAngle * 0.42, 14);
    const desiredMod = (360 - ((sectorCenterAngle + jitter) % 360) + 360) % 360;
    const currentMod = ((rotationRef.current % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 5 * 360;
    const nextAngle = rotationRef.current + extraSpins + delta;

    rotationRef.current = nextAngle;
    setRotationDeg(nextAngle);

    // Subtle tick cues decelerating along the spin
    const tickTimers: number[] = [];
    const tickMoments = [120, 260, 420, 610, 840, 1100, 1400, 1740, 2120, 2550, 2950];
    tickMoments.forEach((ms) => {
      const id = window.setTimeout(() => playWheelTick(silentMode), ms);
      tickTimers.push(id);
    });

    const finishTimer = window.setTimeout(() => {
      playWheelLand(silentMode);
      onSpinCompleteRef.current?.();
    }, 3350);

    return () => {
      tickTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(finishTimer);
    };
  }, [spinNonce, isSpinning, targetSectorIndex, count, sliceAngle, silentMode]);

  const containerSize =
    size === 'lg'
      ? 'w-[310px] h-[310px] sm:w-[390px] sm:h-[390px]'
      : 'w-[270px] h-[270px] sm:w-[330px] sm:h-[330px]';

  const rimDots = Array.from({ length: 24 }, (_, idx) => {
    const angle = idx * (360 / 24);
    return polarToCartesian(200, 200, 190, angle);
  });

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Top golden pointer */}
      <div
        className="relative z-20 -mb-4 flex flex-col items-center"
        aria-hidden="true"
      >
        <svg width="38" height="40" viewBox="0 0 38 40" className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]">
          <defs>
            <linearGradient id="pointerGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5dc8e" />
              <stop offset="55%" stopColor="#d9b24c" />
              <stop offset="100%" stopColor="#8b6516" />
            </linearGradient>
          </defs>
          <path
            d="M19 38 L5 10 C3.5 6.8 6 3 9.6 3 L28.4 3 C32 3 34.5 6.8 33 10 Z"
            fill="url(#pointerGold)"
            stroke="#1b150c"
            strokeWidth="2"
          />
          <circle cx="19" cy="12" r="3.5" fill="#1b150c" />
        </svg>
      </div>

      {/* Main Wheel */}
      <div className={`relative ${containerSize}`}>
        <svg
          viewBox="0 0 400 400"
          className="h-full w-full drop-shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
          role="img"
          aria-label="Roleta da Verdade"
        >
          <defs>
            <radialGradient id="wheelRimGrad" cx="50%" cy="50%" r="50%">
              <stop offset="86%" stopColor="#261e12" />
              <stop offset="93%" stopColor="#d9b24c" />
              <stop offset="97%" stopColor="#f5dc8e" />
              <stop offset="100%" stopColor="#7a5812" />
            </radialGradient>
            <radialGradient id="hubGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f5dc8e" />
              <stop offset="55%" stopColor="#d9b24c" />
              <stop offset="100%" stopColor="#7e5b14" />
            </radialGradient>
          </defs>

          {/* Outer Brass Ring */}
          <circle cx="200" cy="200" r="197" fill="url(#wheelRimGrad)" stroke="#1b150c" strokeWidth="2.5" />

          {/* Rim Studs */}
          {rimDots.map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={i % 2 === 0 ? 3.2 : 2.1}
              fill={i % 2 === 0 ? '#fdf3d0' : '#8c691c'}
            />
          ))}

          {/* Rotating Wheel Group */}
          <g
            style={{
              transformOrigin: '200px 200px',
              transform: `rotate(${rotationDeg}deg)`,
              transition: isSpinning
                ? 'transform 3.3s cubic-bezier(0.14, 0.84, 0.22, 1)'
                : 'none',
            }}
          >
            {count === 1 ? (
              <circle cx="200" cy="200" r="179" fill={safeSectors[0].color} stroke="#1b150c" strokeWidth="2" />
            ) : (
              safeSectors.map((sector, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = (idx + 1) * sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const labelPos = polarToCartesian(200, 200, 118, midAngle);
                const normalizedMid = ((midAngle % 360) + 360) % 360;
                const textRotate =
                  normalizedMid > 180 ? normalizedMid + 90 : normalizedMid - 90;
                const displayText =
                  sector.shortLabel.length > 15
                    ? `${sector.shortLabel.slice(0, 14)}…`
                    : sector.shortLabel;

                return (
                  <g key={sector.id}>
                    <path
                      d={describeSectorPath(200, 200, 179, startAngle, endAngle)}
                      fill={sector.color}
                      stroke="#14110b"
                      strokeWidth="2.2"
                    />
                    <path
                      d={describeSectorPath(200, 200, 179, startAngle, endAngle)}
                      fill="none"
                      stroke="rgba(255,245,214,0.16)"
                      strokeWidth="1"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      fill="#fbf8f1"
                      fontSize={count >= 10 ? 9.6 : count >= 8 ? 10.8 : 12}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${textRotate} ${labelPos.x} ${labelPos.y})`}
                      style={{
                        textShadow: '0 1px 3px rgba(0,0,0,0.85)',
                        letterSpacing: '0.01em',
                      }}
                    >
                      {displayText}
                    </text>
                  </g>
                );
              })
            )}

            {/* Inner decorative gold ring */}
            <circle cx="200" cy="200" r="46" fill="#17130c" stroke="#d9b24c" strokeWidth="3.5" />
          </g>
        </svg>

        {/* Center Interactive Spin Medallion */}
        <button
          type="button"
          onClick={onSpinClick}
          disabled={disabled || isSpinning || sectors.length === 0}
          aria-label={ctaLabel}
          className="absolute left-1/2 top-1/2 z-10 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-[#f5dc8e] bg-gradient-to-b from-[#d9b24c] via-[#b88928] to-[#7d5812] text-[#120f09] shadow-[0_6px_22px_rgba(0,0,0,0.65)] transition hover:scale-105 hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RotateCw className={`h-5 w-5 ${isSpinning ? 'animate-spin' : ''}`} />
          <span className="mt-0.5 text-[11px] font-bold uppercase tracking-wider">
            {isSpinning ? 'Girando' : ctaLabel}
          </span>
        </button>
      </div>
    </div>
  );
};
