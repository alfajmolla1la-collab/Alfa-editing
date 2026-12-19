import React, { useState } from 'react';
import { X, Check, Lock, Sparkles, Coins, Play, Layers } from 'lucide-react';
import { GameSettings, PlayerStats, TableThemeId, TourArena } from '../../types/pool';
import { TABLE_THEMES } from '../../game/poolConstants';
import { TABLE_STICKERS, TableStickerDef } from '../../game/stickerCatalog';
import { TOUR_ARENAS } from '../../game/tourCatalog';
import { formatChips } from '../../services/poolStorage';

interface TableCollectionModalProps {
  stats: PlayerStats;
  settings: GameSettings;
  onClose: () => void;
  onSelectTheme: (theme: TableThemeId) => void;
  onSelectSticker: (stickerId: string) => void;
  onBuySticker: (sticker: TableStickerDef) => void;
  onPlayArena: (arena: TourArena) => void;
}

const FEATURED_TABLES = ['table-1m', 'table-5m', 'table-10m'];

export const TableCollectionModal: React.FC<TableCollectionModalProps> = ({
  stats,
  settings,
  onClose,
  onSelectTheme,
  onSelectSticker,
  onBuySticker,
  onPlayArena,
}) => {
  const [tab, setTab] = useState<'stickers' | 'tables'>('stickers');
  const activeSticker = TABLE_STICKERS.find((s) => s.id === stats.selectedStickerId) ?? TABLE_STICKERS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2.5 sm:p-4">
      <div className="w-full max-w-[860px] h-[90vh] max-h-[520px] rounded-2xl border border-emerald-400/35 bg-[#101827] text-white flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-gradient-to-r from-[#0f2f24] via-[#17253e] to-[#0f2f24] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('stickers')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                tab === 'stickers'
                  ? 'bg-amber-400 text-[#1e1202]'
                  : 'bg-white/10 text-white/75 hover:bg-white/15'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Table Stickers ({stats.unlockedStickerIds.length}/{TABLE_STICKERS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('tables')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                tab === 'tables'
                  ? 'bg-emerald-400 text-[#04140d]'
                  : 'bg-white/10 text-white/75 hover:bg-white/15'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Tables (1M / 5M / 10M)
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-black/45 text-[11px] font-mono font-black text-amber-300">
              <Coins className="w-3.5 h-3.5" /> {formatChips(stats.coins)}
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

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
          {tab === 'stickers' && (
            <div className="flex flex-col gap-3">
              {/* Live Mini Table Cloth Preview */}
              <div
                className="relative h-24 rounded-2xl border-4 overflow-hidden flex items-center justify-center shadow-inner"
                style={{
                  borderColor: TABLE_THEMES[settings.tableTheme].railWoodOuter,
                  background: `radial-gradient(circle at center, ${TABLE_THEMES[settings.tableTheme].feltCenter}, ${TABLE_THEMES[settings.tableTheme].feltEdge})`,
                }}
              >
                <div className="w-16 h-16 rounded-full border border-white/30 bg-black/15 flex flex-col items-center justify-center opacity-70">
                  <span className="text-2xl leading-none">{activeSticker.emoji}</span>
                  <span className="text-[8px] font-black uppercase tracking-wider text-white/90 mt-0.5">
                    {activeSticker.id === 'none' ? 'CLEAN' : activeSticker.name.split(' ')[0]}
                  </span>
                </div>
                <span className="absolute bottom-1.5 right-2.5 px-2 py-0.5 rounded bg-black/45 text-[9px] font-bold text-white/80">
                  Live Felt Decal Preview · Subtle & Non-Blocking
                </span>
              </div>

              {/* Sticker Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TABLE_STICKERS.map((st) => {
                  const unlocked = stats.unlockedStickerIds.includes(st.id);
                  const selected = stats.selectedStickerId === st.id;
                  const canAfford = stats.coins >= st.priceCoins;
                  return (
                    <div
                      key={st.id}
                      className={`rounded-xl border p-2.5 flex flex-col items-center text-center gap-1.5 transition ${
                        selected
                          ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                          : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <div
                        className="w-12 h-12 rounded-full border-2 flex items-center justify-center text-2xl bg-black/35"
                        style={{ borderColor: st.accent }}
                      >
                        {st.emoji}
                      </div>
                      <div>
                        <div className="text-xs font-extrabold leading-tight">{st.name}</div>
                        <div className="text-[9px] text-white/55 mt-0.5">{st.subtitle}</div>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectSticker(st.id)}
                          className={`mt-auto w-full py-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 active:scale-95 transition ${
                            selected
                              ? 'bg-emerald-400 text-[#04140d]'
                              : 'bg-white/10 hover:bg-white/20 text-white'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                          {selected ? 'Active' : 'Equip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuySticker(st)}
                          className={`mt-auto w-full py-1.5 rounded-lg text-[10px] font-black flex items-center justify-center gap-1 active:scale-95 transition ${
                            canAfford
                              ? 'bg-amber-400 text-[#1e1202]'
                              : 'bg-white/5 text-white/40 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          {formatChips(st.priceCoins)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'tables' && (
            <div className="flex flex-col gap-3">
              {/* Cloth Theme Selector */}
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(TABLE_THEMES) as TableThemeId[]).map((tid) => {
                  const t = TABLE_THEMES[tid];
                  const active = settings.tableTheme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onSelectTheme(tid)}
                      className={`rounded-xl border p-2 flex flex-col items-center gap-1.5 transition active:scale-95 ${
                        active ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/10 bg-white/[0.04]'
                      }`}
                    >
                      <div
                        className="w-full h-10 rounded-lg border-4"
                        style={{
                          borderColor: t.railWoodOuter,
                          background: `radial-gradient(circle, ${t.feltCenter}, ${t.feltEdge})`,
                        }}
                      />
                      <span className="text-[10px] font-extrabold">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* High-Stakes 1M / 5M / 10M Table Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {FEATURED_TABLES.map((id) => {
                  const arena = TOUR_ARENAS.find((a) => a.id === id);
                  if (!arena) return null;
                  const entry = stats.customEntryFeeByTour[arena.id] ?? arena.entryFee;
                  const prize = entry * 2;
                  const canAfford = stats.coins >= entry;
                  return (
                    <div
                      key={arena.id}
                      className="rounded-2xl border-2 border-white/25 p-3 flex flex-col justify-between gap-2 shadow-lg"
                      style={{ background: `linear-gradient(155deg, ${arena.cardFrom}, ${arena.cardTo})` }}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-['Outfit'] text-base font-black">{arena.name}</span>
                          <span className="px-1.5 py-0.5 rounded bg-black/40 text-[9px] font-black text-amber-300">
                            {arena.aiDifficulty.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[10px] text-white/80">{arena.subtitle}</div>
                      </div>
                      <div className="rounded-xl bg-black/30 p-2 text-center border border-white/10">
                        <div className="text-[9px] uppercase text-white/70">Prize Pool</div>
                        <div className="font-mono text-lg font-black text-amber-300">
                          {formatChips(prize)}
                        </div>
                        <div className="text-[9px] text-white/80">Entry: {formatChips(entry)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPlayArena(arena);
                        }}
                        className={`w-full py-2 rounded-xl font-black text-xs flex items-center justify-center gap-1 active:scale-95 transition ${
                          canAfford
                            ? 'bg-emerald-400 text-[#04140d]'
                            : 'bg-white/20 text-white border border-white/30'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {canAfford ? `Play ${arena.ringBadge}` : 'Play Practice'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
