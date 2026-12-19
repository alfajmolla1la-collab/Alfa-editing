import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import { ManagedGame } from '../../types/gamespace';

interface LaunchSplashModalProps {
  game: ManagedGame;
  statusMessage: string | null;
  openedPlayStore: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

export const LaunchSplashModal: React.FC<LaunchSplashModalProps> = ({
  game,
  statusMessage,
  openedPlayStore,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStep(1), 350);
    const t2 = window.setTimeout(() => setStep(2), 700);
    const t3 = window.setTimeout(() => {
      setStep(3);
      onComplete();
    }, 1150);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [game.id, onComplete]);

  const checklist = [
    `Applying ${game.customProfile.targetOrientation} orientation`,
    `Graphics profile: ${game.customProfile.graphicsProfile}`,
    'Opening official game package',
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#050907]/95 flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-3xl overflow-hidden bg-[#0D1511] border border-emerald-500/35 shadow-2xl">
        <div className="relative h-44 bg-black overflow-hidden">
          <img
            src={game.coverUrl}
            alt={game.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1511] via-black/30 to-transparent" />
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close launch screen"
            className="absolute top-3 right-3 w-10 h-10 rounded-xl bg-black/60 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-4 left-5 flex items-center gap-3">
            <img
              src={game.iconUrl}
              alt={game.name}
              className="w-12 h-12 rounded-2xl object-cover border border-white/20"
            />
            <div>
              <div className="text-xs text-emerald-400 font-medium">ALFAJ GAME SPACE</div>
              <h2 className="text-xl font-bold text-white leading-tight">{game.name}</h2>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2.5">
            {checklist.map((label, idx) => {
              const done = step > idx;
              return (
                <div key={label} className="flex items-center gap-2.5 text-xs">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      done ? 'bg-emerald-500 text-[#031209]' : 'bg-white/10 text-zinc-500'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                  </div>
                  <span className={done ? 'text-white font-medium' : 'text-zinc-400'}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>

          {statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 leading-relaxed">
              {statusMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {openedPlayStore && (
              <a
                href={`https://play.google.com/store/apps/details?id=${encodeURIComponent(game.packageName)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 rounded-xl bg-emerald-500 text-[#031209] text-xs font-bold flex items-center gap-1.5"
              >
                <span>Open Play Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
