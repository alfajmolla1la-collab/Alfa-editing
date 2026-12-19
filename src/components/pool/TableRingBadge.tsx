import React from 'react';

interface TableRingBadgeProps {
  badge: string;
  ringColor: string;
  ringGem: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  owned?: boolean;
  equipped?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { outer: 'w-7 h-7', border: 'border-[3px]', text: 'text-[7px]', gem: 'w-2 h-2 -top-0.5' },
  sm: { outer: 'w-10 h-10', border: 'border-[3.5px]', text: 'text-[8px]', gem: 'w-2.5 h-2.5 -top-1' },
  md: { outer: 'w-12 h-12', border: 'border-4', text: 'text-[9px]', gem: 'w-3 h-3 -top-1' },
  lg: { outer: 'w-16 h-16', border: 'border-[5px]', text: 'text-[11px]', gem: 'w-3.5 h-3.5 -top-1.5' },
};

export const TableRingBadge: React.FC<TableRingBadgeProps> = ({
  badge,
  ringColor,
  ringGem,
  size = 'md',
  owned = true,
  equipped = false,
  className = '',
}) => {
  const s = SIZE_MAP[size];
  return (
    <div
      className={`relative shrink-0 rounded-full ${s.outer} ${s.border} flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.4)] transition ${
        owned ? 'opacity-100' : 'opacity-35 grayscale'
      } ${equipped ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-black/70 scale-105' : ''} ${className}`}
      style={{
        borderColor: ringColor,
        background: `radial-gradient(circle at 32% 28%, ${ringGem}, #181026 70%, #05030a 100%)`,
      }}
    >
      {/* Inner metallic bevel ring */}
      <span
        className="absolute inset-[2px] rounded-full border border-white/45 pointer-events-none"
        style={{ boxShadow: `inset 0 0 8px ${ringGem}` }}
      />
      {/* Top crown jewel */}
      <span
        className={`absolute ${s.gem} rounded-full rotate-45 border border-white/85 shadow-sm pointer-events-none`}
        style={{ backgroundColor: ringGem }}
      />
      {/* Glossy arc highlight */}
      <span className="absolute top-[16%] left-[18%] w-[36%] h-[18%] rounded-full bg-white/45 -rotate-30 blur-[0.4px] pointer-events-none" />
      <span className={`relative z-10 font-black tracking-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${s.text}`}>
        {badge}
      </span>
    </div>
  );
};
