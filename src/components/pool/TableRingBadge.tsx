import React from 'react';
import { RingRarity } from '../../types/pool';

interface TableRingBadgeProps {
  badge: string;
  ringColor: string;
  ringGem: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  owned?: boolean;
  equipped?: boolean;
  rarity?: RingRarity;
  animated?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { outer: 'w-7 h-7', border: 'border-[3px]', text: 'text-[7px]', gem: 'w-2 h-2 -top-1', pip: 'w-1 h-1' },
  sm: { outer: 'w-10 h-10', border: 'border-[3.5px]', text: 'text-[8px]', gem: 'w-2.5 h-2.5 -top-1', pip: 'w-1.5 h-1.5' },
  md: { outer: 'w-12 h-12', border: 'border-4', text: 'text-[9px]', gem: 'w-3 h-3 -top-1.5', pip: 'w-1.5 h-1.5' },
  lg: { outer: 'w-16 h-16', border: 'border-[5px]', text: 'text-[11px]', gem: 'w-4 h-4 -top-2', pip: 'w-2 h-2' },
};

const RARITY_GLOW: Record<RingRarity, string> = {
  bronze: 'rgba(217, 119, 6, 0.45)',
  silver: 'rgba(226, 232, 240, 0.55)',
  gold: 'rgba(250, 204, 21, 0.65)',
  diamond: 'rgba(103, 232, 249, 0.72)',
  emerald: 'rgba(16, 185, 129, 0.7)',
  ruby: 'rgba(244, 63, 94, 0.72)',
  legendary: 'rgba(250, 204, 21, 0.85)',
  seasonal: 'rgba(216, 180, 254, 0.78)',
};

export const TableRingBadge: React.FC<TableRingBadgeProps> = ({
  badge,
  ringColor,
  ringGem,
  size = 'md',
  owned = true,
  equipped = false,
  rarity,
  animated = true,
  className = '',
}) => {
  const s = SIZE_MAP[size];
  const glowColor = rarity ? RARITY_GLOW[rarity] : ringGem;
  const isHighRarity = rarity === 'legendary' || rarity === 'diamond' || rarity === 'seasonal' || rarity === 'ruby';

  return (
    <div
      className={`relative shrink-0 rounded-full ${s.outer} ${s.border} flex items-center justify-center transition ${
        owned ? 'opacity-100' : 'opacity-35 grayscale'
      } ${equipped ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-black/70 scale-105' : ''} ${className}`}
      style={{
        borderColor: ringColor,
        background: `radial-gradient(circle at 30% 25%, ${ringGem}, #1c1028 68%, #040208 100%)`,
        boxShadow: owned
          ? `0 6px 14px rgba(0,0,0,0.58), 0 0 ${isHighRarity ? 14 : 8}px ${glowColor}, inset 0 2px 4px rgba(255,255,255,0.45)`
          : '0 4px 10px rgba(0,0,0,0.45)',
      }}
    >
      {/* Subtle outer pulsing shimmer for owned high-rarity / equipped rings */}
      {owned && animated && (equipped || isHighRarity) && (
        <span
          className="absolute -inset-[4px] rounded-full border border-white/40 animate-pulse pointer-events-none"
          style={{ borderColor: glowColor }}
        />
      )}
      {/* Ornate gold/silver filigree dotted inner bezel */}
      <span
        className="absolute inset-[1.5px] rounded-full border border-dashed border-white/55 pointer-events-none"
        style={{ boxShadow: `inset 0 0 8px ${ringGem}` }}
      />
      {/* Top faceted crown jewel with gold prong glow */}
      <span
        className={`absolute ${s.gem} rounded-[2px] rotate-45 border border-white shadow-sm pointer-events-none`}
        style={{
          background: `linear-gradient(135deg, #FFFFFF 0%, ${ringGem} 55%, ${ringColor} 100%)`,
          boxShadow: owned ? `0 0 6px ${ringGem}` : 'none',
        }}
      />
      {/* Side filigree diamond pips */}
      {size !== 'xs' && (
        <>
          <span
            className={`absolute left-[-2px] top-1/2 -translate-y-1/2 ${s.pip} rounded-full rotate-45 border border-white/80 pointer-events-none`}
            style={{ backgroundColor: ringColor }}
          />
          <span
            className={`absolute right-[-2px] top-1/2 -translate-y-1/2 ${s.pip} rounded-full rotate-45 border border-white/80 pointer-events-none`}
            style={{ backgroundColor: ringColor }}
          />
        </>
      )}
      {/* Glossy arc highlight */}
      <span className="absolute top-[15%] left-[18%] w-[38%] h-[18%] rounded-full bg-white/50 -rotate-30 blur-[0.4px] pointer-events-none" />
      <span className={`relative z-10 font-black tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${s.text}`}>
        {badge}
      </span>
    </div>
  );
};
