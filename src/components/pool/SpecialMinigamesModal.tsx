import React, { useState } from 'react';
import { X, Target, Users, Zap, Sparkles, WifiOff, Play } from 'lucide-react';
import { BallSpeedMode, GameMode, PlayerStats } from '../../types/pool';
import { LUCKY_WHEEL_SLICES } from '../../game/tourCatalog';

interface SpecialMinigamesModalProps {
  mode: 'events' | 'minigames';
  stats: PlayerStats;
  onClose: () => void;
  onLaunchQuickMatch: (gameMode: GameMode, speedOverride?: BallSpeedMode) => void;
  onSpinWheelReward: (coins: number, cash: number, xp: number) => void;
}

export const SpecialMinigamesModal: React.FC<SpecialMinigamesModalProps> = ({
  mode,
  stats,
  onClose,
  onLaunchQuickMatch,
  onSpinWheelReward,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [spinResult, setSpinResult] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const canFreeSpin = stats.lastSpinDate !== today;

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setSpinResult(null);
    const sliceIdx = Math.floor(Math.random() * LUCKY_WHEEL_SLICES.length);
    const sliceAngle = 360 / LUCKY_WHEEL_SLICES.length;
    const target = wheelDeg + 360 * 5 + (360 - sliceIdx * sliceAngle - sliceAngle / 2);
    setWheelDeg(target);
    const reward = LUCKY_WHEEL_SLICES[sliceIdx];
    window.setTimeout(() => {
      setSpinning(false);
      setSpinResult(`Won ${reward.label}!`);
      onSpinWheelReward(reward.coins, reward.cash, reward.xp);
    }, 2400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-[700px] max-h-[92vh] overflow-y-auto rounded-2xl border border-teal-400/35 bg-[#111827] text-white p-4 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-['Outfit'] text-lg font-black text-teal-300">
              {mode === 'events' ? 'Special Events & Arenas' : 'Mini-Games & Practice'}
            </h2>
            <p className="text-[11px] text-white/60">
              {mode === 'events'
                ? 'High-speed pool challenges, offline AI battles, and 2-player local matches'
                : 'Warm up your spin shots in Practice Mode or spin the Lucky Wheel'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Mode cards */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onLaunchQuickMatch('practice')}
              className="rounded-xl p-3 bg-gradient-to-r from-teal-700/80 to-emerald-900/80 border border-teal-300/40 flex items-center justify-between text-left active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-2.5">
                <Target className="w-7 h-7 text-teal-200 shrink-0" />
                <div>
                  <div className="text-xs font-black">Practice Mode</div>
                  <div className="text-[10px] text-white/75">Free solo table · Master spin & aim</div>
                </div>
              </div>
              <Play className="w-4 h-4 text-teal-200 fill-current shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onLaunchQuickMatch('vs_ai', 'ultra_fast')}
              className="rounded-xl p-3 bg-gradient-to-r from-amber-600/85 to-rose-800/85 border border-amber-300/50 flex items-center justify-between text-left active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-2.5">
                <Zap className="w-7 h-7 text-yellow-200 shrink-0" />
                <div>
                  <div className="text-xs font-black">Ultra Fast Speed Event</div>
                  <div className="text-[10px] text-white/80">1.75× ball speed · Max adrenaline</div>
                </div>
              </div>
              <Play className="w-4 h-4 text-yellow-200 fill-current shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onLaunchQuickMatch('local_2p')}
              className="rounded-xl p-3 bg-gradient-to-r from-blue-700/85 to-indigo-900/85 border border-sky-300/45 flex items-center justify-between text-left active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-2.5">
                <Users className="w-7 h-7 text-sky-200 shrink-0" />
                <div>
                  <div className="text-xs font-black">2 Player Local Match</div>
                  <div className="text-[10px] text-white/80">Pass & play on the same screen</div>
                </div>
              </div>
              <Play className="w-4 h-4 text-sky-200 fill-current shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onLaunchQuickMatch('offline')}
              className="rounded-xl p-3 bg-gradient-to-r from-slate-700/85 to-zinc-900/90 border border-white/20 flex items-center justify-between text-left active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-2.5">
                <WifiOff className="w-7 h-7 text-emerald-300 shrink-0" />
                <div>
                  <div className="text-xs font-black">Offline vs AI</div>
                  <div className="text-[10px] text-white/75">Zero internet required</div>
                </div>
              </div>
              <Play className="w-4 h-4 text-emerald-300 fill-current shrink-0" />
            </button>
          </div>

          {/* Lucky Spin Wheel Mini-Game */}
          <div className="rounded-xl bg-black/35 border border-purple-400/35 p-3 flex flex-col items-center justify-between">
            <div className="text-xs font-black text-amber-300 flex items-center gap-1">
              <Sparkles className="w-4 h-4" /> Lucky Spin Wheel
            </div>

            <div className="relative my-2 flex items-center justify-center">
              <div className="absolute -top-1.5 z-10 w-0 h-0 border-l-[7px] border-r-[7px] border-t-[12px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow" />
              <div
                className="w-32 h-32 rounded-full border-4 border-amber-300 shadow-lg transition-transform duration-[2400ms] ease-out overflow-hidden relative"
                style={{
                  transform: `rotate(${wheelDeg}deg)`,
                  background: `conic-gradient(${LUCKY_WHEEL_SLICES.map(
                    (s, i) => `${s.color} ${i * 45}deg ${(i + 1) * 45}deg`
                  ).join(',')})`,
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-[#111827] border-2 border-amber-300 flex items-center justify-center text-[10px] font-black text-amber-200">
                    8
                  </div>
                </div>
              </div>
            </div>

            {spinResult && (
              <div className="text-xs font-black text-emerald-300 mb-1">{spinResult}</div>
            )}

            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="w-full py-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-amber-400 text-[#1e1202] text-xs font-black active:scale-95 transition disabled:opacity-60"
            >
              {spinning ? 'Spinning...' : canFreeSpin ? 'Free Spin!' : 'Spin Again (Bonus)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
