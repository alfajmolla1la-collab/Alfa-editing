import React from 'react';
import { X, Mail, Check, Gift, Coins, Banknote, ShieldCheck } from 'lucide-react';
import { PlayerStats } from '../../types/pool';
import { INBOX_MESSAGES, InboxMessageDef } from '../../game/tourCatalog';
import { formatChips } from '../../services/poolStorage';

interface InboxModalProps {
  stats: PlayerStats;
  onClose: () => void;
  onClaimMessage: (msg: InboxMessageDef) => void;
}

export const InboxModal: React.FC<InboxModalProps> = ({
  stats,
  onClose,
  onClaimMessage,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="w-full max-w-[580px] max-h-[88vh] flex flex-col rounded-2xl border border-sky-400/40 bg-gradient-to-b from-[#16213e] to-[#0c1222] text-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/30 shrink-0">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-sky-300" />
            <div>
              <h2 className="font-['Outfit'] text-base font-black leading-none">Inbox & Rewards</h2>
              <p className="text-[10px] text-white/60">Official updates, gift bonuses & account notices</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inbox"
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-2.5">
          {INBOX_MESSAGES.map((msg) => {
            const claimed = (stats.claimedInboxIds || []).includes(msg.id);
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  claimed
                    ? 'bg-white/[0.03] border-white/10 opacity-75'
                    : 'bg-sky-500/10 border-sky-400/40'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    {msg.category === 'system' ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    ) : (
                      <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    )}
                    <span className="text-[9px] font-black uppercase tracking-wider text-sky-300">
                      {msg.dateLabel}
                    </span>
                  </div>
                  <div className="text-xs font-black text-white">{msg.title}</div>
                  <p className="text-[11px] text-white/70 mt-0.5 leading-snug">{msg.body}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-[10px] font-mono font-bold">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Coins className="w-3 h-3" /> +{formatChips(msg.rewardCoins)}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-300">
                      <Banknote className="w-3 h-3" /> +{msg.rewardCash} Cash
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={claimed}
                  onClick={() => onClaimMessage(msg)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black shrink-0 flex items-center justify-center gap-1 transition ${
                    claimed
                      ? 'bg-white/10 text-white/45 cursor-not-allowed'
                      : 'bg-gradient-to-r from-emerald-400 to-green-300 text-[#03140b] active:scale-95 shadow'
                  }`}
                >
                  {claimed ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Claimed
                    </>
                  ) : (
                    'Claim'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
