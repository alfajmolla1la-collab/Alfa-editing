import React, { useState } from 'react';
import { X, Shield, Users, Trophy, Plus, LogOut, Crown } from 'lucide-react';
import { PlayerClub, PlayerStats } from '../../types/pool';

interface ClubsModalProps {
  stats: PlayerStats;
  playerName: string;
  onClose: () => void;
  onSaveClub: (club: PlayerClub | null) => void;
}

const BADGE_COLORS = ['#F59E0B', '#10B981', '#38BDF8', '#A855F7', '#EF4444', '#EC4899'];

export const ClubsModal: React.FC<ClubsModalProps> = ({
  stats,
  playerName,
  onClose,
  onSaveClub,
}) => {
  const [name, setName] = useState(stats.club?.name ?? '');
  const [tag, setTag] = useState(stats.club?.tag ?? '');
  const [color, setColor] = useState(stats.club?.badgeColor ?? BADGE_COLORS[0]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTag = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (cleanName.length < 3) return;
    onSaveClub({
      id: stats.club?.id ?? `club-${Date.now().toString(36)}`,
      name: cleanName.slice(0, 24),
      tag: cleanTag || cleanName.slice(0, 3).toUpperCase(),
      badgeColor: color,
      createdAt: stats.club?.createdAt ?? Date.now(),
      memberCount: 1,
      trophies: stats.trophies,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#1f1636] to-[#0e1222] text-white shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/30">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-['Outfit'] text-base font-black leading-none">Clubs</h2>
              <p className="text-[10px] text-white/60">Create your club emblem & track personal club trophies</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close clubs"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4">
          {stats.club ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-amber-300/40 bg-black/35 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-14 h-14 rounded-2xl border-2 border-white/40 flex flex-col items-center justify-center shadow-lg shrink-0"
                    style={{ background: `linear-gradient(135deg, ${stats.club.badgeColor}, #0f172a)` }}
                  >
                    <Crown className="w-5 h-5 text-white drop-shadow" />
                    <span className="text-[9px] font-black tracking-wider">{stats.club.tag}</span>
                  </div>
                  <div>
                    <div className="text-lg font-['Outfit'] font-black leading-tight">{stats.club.name}</div>
                    <div className="text-[11px] text-white/65 flex items-center gap-3 mt-1">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-sky-300" /> {stats.club.memberCount} Member (Local)
                      </span>
                      <span className="flex items-center gap-1 text-amber-300 font-bold">
                        <Trophy className="w-3.5 h-3.5" /> {stats.trophies}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSaveClub(null)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 text-xs font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" /> Leave
                </button>
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 mb-2">
                  Club Roster
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/35">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#1e1202] text-[8px] font-black">
                      LEADER
                    </span>
                    <span className="text-xs font-extrabold">{playerName || 'Player'}</span>
                    <span className="text-[10px] text-white/55">LV {stats.level}</span>
                  </div>
                  <span className="font-mono text-xs font-black text-amber-300 flex items-center gap-1">
                    <Trophy className="w-3 h-3" /> {stats.trophies}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-white/55 text-center">
                Saved locally to your Permanent Player ID ({stats.uid}). Online shared clubs require cloud sync.
              </p>
            </div>
          ) : (
            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-white/65 block mb-1">
                  Club Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Royal 8 Kings"
                  maxLength={24}
                  className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-white/65 block mb-1">
                  Club Tag (max 5 letters)
                </label>
                <input
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value.toUpperCase())}
                  placeholder="KING"
                  maxLength={5}
                  className="w-full px-3 py-2 rounded-xl bg-black/45 border border-white/15 text-sm font-mono font-bold text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-white/65 mb-1.5">
                  Shield Color
                </div>
                <div className="flex items-center gap-2">
                  {BADGE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-8 h-8 rounded-full border-2 transition ${
                        color === c ? 'border-white scale-110' : 'border-white/25 opacity-75'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={name.trim().length < 3}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] font-black text-xs disabled:opacity-45 active:scale-95 transition"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                Create Club (Free)
              </button>
              <p className="text-[10px] text-white/55 text-center">
                Your club badge & tag persist permanently on this device. Cloud multi-player club chat requires Firebase cloud sync.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
