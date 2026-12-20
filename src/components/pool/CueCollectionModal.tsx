import React, { useMemo, useState } from 'react';
import { X, Search, Check, ArrowUpCircle, Coins, Banknote, Shield, Sparkles } from 'lucide-react';
import { CueDesign, CueTier, PlayerStats } from '../../types/pool';
import {
  CUE_CATALOG,
  CUE_TIER_META,
  computeGlobalCollectionPower,
  getCueUpgradeCost,
  getEffectiveCueStats,
} from '../../game/cueCatalog';
import { CUE_EFFECT_META, resolveEffectiveCueEffect } from '../../game/poolEffects';
import { formatChips } from '../../services/poolStorage';

interface CueCollectionModalProps {
  stats: PlayerStats;
  initialCueId?: string | null;
  onClose: () => void;
  onEquipCue: (cueId: string) => void;
  onBuyCue: (cue: CueDesign) => void;
  onUpgradeCue: (cue: CueDesign) => void;
}

const FILTERS: { id: 'all' | 'owned' | 'dragon' | CueTier; label: string }[] = [
  { id: 'all', label: `All (${CUE_CATALOG.length})` },
  { id: 'mythic', label: '🔥 Mythic' },
  { id: 'legendary', label: '★ Legendary' },
  { id: 'dragon', label: '🐉 Dragon' },
  { id: 'epic', label: 'Epic' },
  { id: 'rare', label: 'Rare' },
  { id: 'pro', label: 'Pro' },
  { id: 'classic', label: 'Classic' },
  { id: 'owned', label: 'Owned' },
];

const CueStickPreview: React.FC<{ cue: CueDesign; compact?: boolean }> = ({ cue, compact }) => {
  const isHighGlow = cue.tier === 'mythic' || cue.tier === 'legendary';
  return (
    <div
      className={`relative w-full flex items-center ${compact ? 'h-4' : 'h-6'} ${isHighGlow && !compact ? 'animate-pulse' : ''}`}
      style={
        cue.glowColor
          ? {
              filter: `drop-shadow(0 0 ${
                cue.tier === 'mythic' ? '12px' : cue.tier === 'legendary' ? '9px' : '6px'
              } ${cue.glowColor})`,
            }
          : undefined
      }
    >
      {/* Tip */}
      <div
        className="w-1.5 h-2 rounded-l-sm shrink-0"
        style={{ backgroundColor: cue.tipColor }}
      />
      {/* Ferrule */}
      <div className="w-2 h-2 bg-[#f5e6c4] shrink-0" />
      {/* Shaft */}
      <div
        className="flex-1 h-2"
        style={{
          background: `linear-gradient(to bottom, ${cue.shaftColor}, ${cue.shaftShade})`,
        }}
      />
      {/* Collar */}
      <div className="w-3 h-2.5 shrink-0" style={{ backgroundColor: cue.collarColor }} />
      {/* Butt wrap */}
      <div
        className="w-[46%] h-3 rounded-r-md relative overflow-hidden shrink-0"
        style={{
          background: `linear-gradient(to bottom, ${cue.buttPrimary}, ${cue.buttSecondary}, ${cue.buttPrimary})`,
        }}
      >
        <div
          className="absolute left-[22%] inset-y-0 w-1.5"
          style={{ backgroundColor: cue.inlayColor }}
        />
        <div
          className="absolute left-[64%] inset-y-0 w-2"
          style={{ backgroundColor: cue.inlayColor }}
        />
        <div
          className="absolute right-0 inset-y-0 w-2"
          style={{ backgroundColor: cue.inlayColor }}
        />
      </div>
    </div>
  );
};

const StatBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-center gap-2 text-[10px]">
    <span className="w-10 font-bold text-white/65 uppercase">{label}</span>
    <div className="flex-1 h-2 rounded-full bg-black/55 overflow-hidden flex gap-px p-[1px]">
      {Array.from({ length: 10 }).map((_, idx) => (
        <span
          key={idx}
          className="flex-1 h-full rounded-[1px]"
          style={{
            backgroundColor: idx < value ? color : 'rgba(255,255,255,0.08)',
          }}
        />
      ))}
    </div>
    <span className="w-4 text-right font-mono font-bold text-white">{value}</span>
  </div>
);

export const CueCollectionModal: React.FC<CueCollectionModalProps> = ({
  stats,
  initialCueId,
  onClose,
  onEquipCue,
  onBuyCue,
  onUpgradeCue,
}) => {
  const [filter, setFilter] = useState<'all' | 'owned' | 'dragon' | CueTier>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialCueId || stats.equippedCueId);
  const [equipFlashId, setEquipFlashId] = useState<string | null>(null);

  const gcp = computeGlobalCollectionPower(stats.cueLevels);
  const ownedCount = Object.keys(stats.cueLevels).length;

  const filteredCues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CUE_CATALOG.filter((c) => {
      if (filter === 'owned' && !(c.id in stats.cueLevels)) return false;
      if (filter === 'dragon' && !c.name.toLowerCase().includes('dragon')) return false;
      if (filter !== 'all' && filter !== 'owned' && filter !== 'dragon' && c.tier !== filter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.tier.includes(q)) return false;
      return true;
    });
  }, [filter, query, stats.cueLevels]);

  const selectedCue = useMemo(
    () => CUE_CATALOG.find((c) => c.id === selectedId) ?? CUE_CATALOG[0],
    [selectedId]
  );

  const selectedOwned = selectedCue.id in stats.cueLevels;
  const selectedLevel = stats.cueLevels[selectedCue.id] ?? 1;
  const isEquipped = stats.equippedCueId === selectedCue.id;
  const effStats = getEffectiveCueStats(selectedCue, selectedLevel);
  const upgradeCost = getCueUpgradeCost(selectedCue, selectedLevel);
  const tierMeta = CUE_TIER_META[selectedCue.tier];
  const cueEffect = resolveEffectiveCueEffect(selectedCue, 'auto');
  const effectMeta = cueEffect === 'none' ? null : CUE_EFFECT_META[cueEffect];
  const canBuy =
    selectedCue.priceCash > 0
      ? stats.cash >= selectedCue.priceCash
      : stats.coins >= selectedCue.priceCoins;
  const canUpgrade =
    selectedOwned && selectedLevel < selectedCue.maxLevel && stats.coins >= upgradeCost;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-[900px] h-[92vh] max-h-[540px] rounded-2xl border border-amber-400/35 bg-[#121629] text-white flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-[#2c214f] via-[#1c2541] to-[#2c214f] border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="font-['Outfit'] text-base sm:text-lg font-black leading-none">
                Cue Collection <span className="text-amber-300">({ownedCount}/{CUE_CATALOG.length})</span>
              </h2>
              <p className="text-[10px] text-white/60 mt-0.5">
                Upgrade cues to boost real Force, Aim Line & Spin physics
              </p>
            </div>
            <span className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-400/45 text-[11px] font-black text-amber-200">
              <Shield className="w-3.5 h-3.5" /> Power {gcp}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-black/45 text-[11px] font-mono font-bold text-amber-300">
              <Coins className="w-3.5 h-3.5" /> {formatChips(stats.coins)}
            </div>
            <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-black/45 text-[11px] font-mono font-bold text-emerald-300">
              <Banknote className="w-3.5 h-3.5" /> {stats.cash}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter & Search bar */}
        <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-black/25 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 border transition ${
                  filter === f.id
                    ? 'bg-amber-400 text-[#1e1202] border-amber-200'
                    : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative w-40 sm:w-48">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search cues..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg bg-white/[0.07] border border-white/15 pl-7 pr-2 py-1 text-[11px] text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Split Content: Grid | Selected Cue Detail */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1.25fr_0.95fr] overflow-hidden">
          {/* Scrollable Cue List */}
          <div className="overflow-y-auto p-2.5 grid grid-cols-2 sm:grid-cols-2 gap-2 content-start">
            {filteredCues.map((cue) => {
              const owned = cue.id in stats.cueLevels;
              const lvl = stats.cueLevels[cue.id] ?? 1;
              const active = cue.id === selectedCue.id;
              const equipped = cue.id === stats.equippedCueId;
              const meta = CUE_TIER_META[cue.tier];
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={() => setSelectedId(cue.id)}
                  className={`rounded-xl border p-2 text-left transition active:scale-[0.98] ${
                    active
                      ? 'bg-indigo-500/25 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                      : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[11px] font-extrabold truncate">{cue.name}</span>
                    <span className={`text-[8px] font-black uppercase px-1 py-0.5 rounded shrink-0 ${meta.badgeBg} ${meta.badgeText}`}>
                      {meta.label}
                    </span>
                  </div>
                  <CueStickPreview cue={cue} compact />
                  <div className="flex items-center justify-between mt-1 text-[9px]">
                    {equipped ? (
                      <span className="font-black text-emerald-300 flex items-center gap-0.5">
                        <Check className="w-3 h-3" /> Equipped
                      </span>
                    ) : owned ? (
                      <span className="font-bold text-sky-300">LV {lvl}/{cue.maxLevel}</span>
                    ) : cue.priceCash > 0 ? (
                      <span className="font-mono font-bold text-emerald-300">{cue.priceCash} Cash</span>
                    ) : (
                      <span className="font-mono font-bold text-amber-300">{formatChips(cue.priceCoins)}</span>
                    )}
                    <span className="text-white/45 font-mono">#{cue.index}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Selected Cue Showcase & Upgrade Actions */}
          <div className="border-t md:border-t-0 md:border-l border-white/10 bg-black/30 p-3.5 flex flex-col justify-between gap-2.5 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${tierMeta.badgeBg} ${tierMeta.badgeText} border ${tierMeta.border}`}>
                    {tierMeta.label} Tier
                  </span>
                  {effectMeta && (
                    <span className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${effectMeta.badgeBg} ${effectMeta.badgeText}`}>
                      <Sparkles className="w-2.5 h-2.5" /> {effectMeta.label} FX
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-mono text-white/55">
                  Cue #{selectedCue.index} / {CUE_CATALOG.length}
                </span>
              </div>
              <h3 className="font-['Outfit'] text-lg font-black">{selectedCue.name}</h3>
              {selectedCue.description && (
                <p className="text-[10px] text-white/65 mt-0.5">{selectedCue.description}</p>
              )}
              <div
                className={`my-3 px-3 py-4 rounded-xl bg-gradient-to-br from-[#0e3f25] to-[#061e12] border transition-all duration-300 ${
                  equipFlashId === selectedCue.id
                    ? 'border-yellow-300 shadow-[0_0_26px_rgba(250,204,21,0.75)] scale-[1.03]'
                    : 'border-emerald-400/25'
                }`}
              >
                <CueStickPreview cue={selectedCue} />
              </div>

              <div className="flex flex-col gap-1.5 bg-white/[0.04] rounded-xl p-2.5 border border-white/10">
                <StatBar label="Force" value={effStats.force} color="#F59E0B" />
                <StatBar label="Aim" value={effStats.aim} color="#38BDF8" />
                <StatBar label="Spin" value={effStats.spin} color="#A855F7" />
                <StatBar label="Time" value={effStats.time} color="#10B981" />
              </div>
              <div className="mt-2 text-[10px] text-white/60 text-center">
                Shot Force Multiplier:{' '}
                <span className="font-mono font-bold text-amber-300">
                  {Math.round(effStats.forceMult * 100)}%
                </span>{' '}
                · Aim Guide:{' '}
                <span className="font-mono font-bold text-sky-300">
                  {Math.round(effStats.aimLengthMult * 100)}%
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {selectedOwned ? (
                <>
                  <button
                    type="button"
                    disabled={isEquipped}
                    onClick={() => {
                      setEquipFlashId(selectedCue.id);
                      onEquipCue(selectedCue.id);
                      setTimeout(() => setEquipFlashId(null), 650);
                    }}
                    className={`w-full py-2.5 rounded-xl font-black text-xs transition ${
                      isEquipped
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                        : 'bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b] active:scale-95'
                    }`}
                  >
                    {isEquipped ? 'Equipped on Table' : 'Equip Cue'}
                  </button>
                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => onUpgradeCue(selectedCue)}
                    className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold border transition ${
                      selectedLevel >= selectedCue.maxLevel
                        ? 'bg-amber-400/15 border-amber-400/35 text-amber-200 cursor-default'
                        : canUpgrade
                        ? 'bg-amber-400 text-[#1e1202] border-yellow-200 active:scale-95'
                        : 'bg-white/5 border-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    {selectedLevel >= selectedCue.maxLevel
                      ? 'Max Level Reached'
                      : `Upgrade to LV ${selectedLevel + 1} (${formatChips(upgradeCost)})`}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyCue(selectedCue)}
                  className={`w-full py-2.5 rounded-xl font-black text-xs transition ${
                    canBuy
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] active:scale-95'
                      : 'bg-white/10 text-white/45 cursor-not-allowed'
                  }`}
                >
                  {selectedCue.priceCash > 0
                    ? `Unlock for ${selectedCue.priceCash} Cash`
                    : `Unlock for ${formatChips(selectedCue.priceCoins)} Coins`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
