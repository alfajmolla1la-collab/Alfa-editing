import React from 'react';
import { X, Coins, Gem, PackageOpen, Palette, Sparkles } from 'lucide-react';
import { GameSettings, PlayerStats, TableThemeId } from '../../types/pool';
import { TABLE_THEMES } from '../../game/poolConstants';
import { formatChips } from '../../services/poolStorage';

interface ShopModalProps {
  stats: PlayerStats;
  settings: GameSettings;
  onClose: () => void;
  onClaimFreeCoins: () => void;
  onExchangeCashForCoins: (cashCost: number, coinGain: number) => void;
  onOpenSurpriseChest: (cashCost: number) => void;
  onSelectTheme: (theme: TableThemeId) => void;
}

const COIN_BUNDLES = [
  { id: 'b1', cash: 5, coins: 15000, label: 'Starter Stack', badge: 'Popular' },
  { id: 'b2', cash: 12, coins: 45000, label: 'Pro Roll', badge: '+25%' },
  { id: 'b3', cash: 25, coins: 120000, label: 'Championship Bag', badge: 'Best Value' },
];

export const ShopModal: React.FC<ShopModalProps> = ({
  stats,
  settings,
  onClose,
  onClaimFreeCoins,
  onExchangeCashForCoins,
  onOpenSurpriseChest,
  onSelectTheme,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-[760px] max-h-[92vh] overflow-y-auto rounded-2xl border border-amber-400/35 bg-[#121629] text-white shadow-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-['Outfit'] text-lg font-black text-amber-300">Pro Shop</h2>
            <p className="text-[11px] text-white/60">
              Grab bonus chips, unlock Mystery Cue Boxes, and swap table felt themes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/45 text-[11px] font-mono font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5" /> {formatChips(stats.coins)}
            </span>
            <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/45 text-[11px] font-mono font-bold text-cyan-300" title="Diamonds">
              <Gem className="w-3.5 h-3.5" /> {stats.cash}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Free Bonus Banner + Surprise Box */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-3.5">
          <div className="rounded-xl bg-gradient-to-r from-emerald-800/80 to-green-900/80 border border-emerald-400/45 p-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-black flex items-center gap-1 text-emerald-200">
                <Sparkles className="w-4 h-4" /> Free Player Gift
              </div>
              <div className="text-[11px] text-white/80 mt-0.5">+2,500 Coins instant refill</div>
            </div>
            <button
              type="button"
              onClick={onClaimFreeCoins}
              className="px-3 py-1.5 rounded-lg bg-emerald-400 text-[#03140b] text-xs font-black active:scale-95 transition"
            >
              Claim
            </button>
          </div>

          <div className="rounded-xl bg-gradient-to-r from-purple-800/80 to-indigo-900/80 border border-purple-300/45 p-3 flex items-center justify-between">
            <div>
              <div className="text-xs font-black flex items-center gap-1 text-amber-200">
                <PackageOpen className="w-4 h-4" /> Mystery Cue Box
              </div>
              <div className="text-[11px] text-white/80 mt-0.5">Unlocks a random new cue + coins</div>
            </div>
            <button
              type="button"
              disabled={stats.cash < 8}
              onClick={() => onOpenSurpriseChest(8)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                stats.cash >= 8
                  ? 'bg-amber-400 text-[#1e1202] active:scale-95'
                  : 'bg-white/10 text-white/40 cursor-not-allowed'
              }`}
            >
              8 Diamonds
            </button>
          </div>
        </div>

        {/* Coin Bundles */}
        <div className="mb-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
            Exchange Diamonds for Coins
          </div>
          <div className="grid grid-cols-3 gap-2">
            {COIN_BUNDLES.map((b) => {
              const canAfford = stats.cash >= b.cash;
              return (
                <div
                  key={b.id}
                  className="rounded-xl bg-white/[0.05] border border-white/10 p-3 flex flex-col items-center text-center"
                >
                  <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 mb-1">
                    {b.badge}
                  </span>
                  <Coins className="w-7 h-7 text-amber-400 mb-1" />
                  <div className="font-mono text-base font-black text-amber-200">
                    {formatChips(b.coins)}
                  </div>
                  <div className="text-[10px] text-white/55 mb-2">{b.label}</div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onExchangeCashForCoins(b.cash, b.coins)}
                    className={`w-full py-1.5 rounded-lg text-xs font-black transition ${
                      canAfford
                        ? 'bg-emerald-400 text-[#03140b] active:scale-95'
                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {b.cash} Diamonds
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Table Felt Themes */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55 mb-1.5 flex items-center gap-1">
            <Palette className="w-3.5 h-3.5" /> Table Felt Themes (Free)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(TABLE_THEMES) as TableThemeId[]).map((tid) => {
              const t = TABLE_THEMES[tid];
              const active = settings.tableTheme === tid;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onSelectTheme(tid)}
                  className={`rounded-xl border p-2.5 flex items-center gap-2 transition active:scale-95 ${
                    active
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                  }`}
                >
                  <span
                    className="w-7 h-7 rounded-lg border border-white/30 shrink-0"
                    style={{ backgroundColor: t.feltCenter }}
                  />
                  <div className="text-left min-w-0">
                    <div className="text-[11px] font-bold truncate">{t.label}</div>
                    <div className="text-[9px] text-white/55">
                      {active ? 'Equipped' : 'Tap to apply'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
