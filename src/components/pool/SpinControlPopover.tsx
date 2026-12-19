import React, { useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { SpinOffset } from '../../types/pool';

interface SpinControlPopoverProps {
  spin: SpinOffset;
  onChange: (spin: SpinOffset) => void;
  onClose: () => void;
}

const MAX_SPIN_RADIUS = 0.84;

export const SpinControlPopover: React.FC<SpinControlPopoverProps> = ({
  spin,
  onChange,
  onClose,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const r = rect.width / 2;
    let dx = (clientX - cx) / r;
    let dy = -(clientY - cy) / r; // +y = top spin (follow)
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_SPIN_RADIUS) {
      dx = (dx / dist) * MAX_SPIN_RADIUS;
      dy = (dy / dist) * MAX_SPIN_RADIUS;
    }
    onChange({ x: Number(dx.toFixed(2)), y: Number(dy.toFixed(2)) });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    e.stopPropagation();
    updateFromClientPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    e.stopPropagation();
  };

  const dotLeftPct = 50 + spin.x * 46;
  const dotTopPct = 50 - spin.y * 46;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end p-3 pt-14 bg-black/35"
      onClick={onClose}
    >
      <div
        className="w-[216px] rounded-2xl border border-white/15 bg-[#0d1915]/95 backdrop-blur-md p-3.5 shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <h3 className="text-xs font-bold tracking-wider uppercase text-emerald-300">
              Cue Spin
            </h3>
            <p className="text-[10px] text-white/55">Drag red tip point</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close spin control"
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/10 hover:bg-white/20 active:scale-95 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative flex flex-col items-center">
          <span className="text-[9px] font-semibold uppercase tracking-widest text-white/45 mb-1">
            Top / Follow
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-semibold uppercase text-white/45">L</span>
            <div
              ref={padRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative w-32 h-32 rounded-full cursor-crosshair select-none touch-none shadow-[inset_0_-14px_26px_rgba(0,0,0,0.34),0_10px_25px_rgba(0,0,0,0.55)]"
              style={{
                background:
                  'radial-gradient(circle at 33% 30%, #ffffff 0%, #f1f0e8 48%, #c9c7bd 88%, #9b9990 100%)',
              }}
            >
              {/* Subtle crosshair guides */}
              <div className="absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-black/15 pointer-events-none" />
              <div className="absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-black/15 pointer-events-none" />
              <div className="absolute inset-2 rounded-full border border-black/10 pointer-events-none" />

              {/* Specular gloss */}
              <div className="absolute top-3 left-5 w-8 h-4 rounded-full bg-white/70 blur-[2px] -rotate-30 pointer-events-none" />

              {/* Red chalk tip indicator */}
              <div
                className="absolute w-5 h-5 rounded-full -translate-x-1/2 -translate-y-1/2 border-2 border-white shadow-md pointer-events-none"
                style={{
                  left: `${dotLeftPct}%`,
                  top: `${dotTopPct}%`,
                  background: 'radial-gradient(circle at 35% 35%, #f87171, #dc2626 65%, #7f1d1d)',
                }}
              />
            </div>
            <span className="text-[9px] font-semibold uppercase text-white/45">R</span>
          </div>
          <span className="text-[9px] font-semibold uppercase tracking-widest text-white/45 mt-1">
            Back / Draw
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-white/65">
          <span>
            X {spin.x > 0 ? `+${spin.x}` : spin.x} · Y {spin.y > 0 ? `+${spin.y}` : spin.y}
          </span>
          <button
            type="button"
            onClick={() => onChange({ x: 0, y: 0 })}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-sans font-semibold text-[10px] active:scale-95 transition"
          >
            <RotateCcw className="w-3 h-3" />
            Center
          </button>
        </div>
      </div>
    </div>
  );
};
