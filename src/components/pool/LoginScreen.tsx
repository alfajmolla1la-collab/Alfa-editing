import React, { useEffect, useState } from 'react';
import { ChevronLeft, Loader2, ShieldCheck, UserRound, RefreshCw } from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  FirebaseProviderId,
  checkFirebaseHealth,
  connectFirebaseProvider,
  getFirebaseProjectInfo,
  signInAsGuestFirebase,
} from '../../services/firebaseAccountService';

interface LoginScreenProps {
  stats: PlayerStats;
  settings: GameSettings;
  canGoBack?: boolean;
  onBack?: () => void;
  onAuthenticated: (result: {
    mergedStats?: PlayerStats;
    displayName?: string;
    isGuest?: boolean;
    localGuestOnly?: boolean;
    notice?: string;
  }) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  stats,
  settings,
  canGoBack = false,
  onBack,
  onAuthenticated,
}) => {
  const [busy, setBusy] = useState<'facebook' | 'google' | 'guest' | null>(null);
  const [firebaseChecking, setFirebaseChecking] = useState(true);
  const [firebaseOnline, setFirebaseOnline] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<'facebook' | 'google' | 'guest' | null>(null);
  const project = getFirebaseProjectInfo();

  const checkHealth = async () => {
    setFirebaseChecking(true);
    const res = await checkFirebaseHealth();
    setFirebaseOnline(res.ok);
    setFirebaseChecking(false);
  };

  useEffect(() => {
    void checkHealth();
  }, []);

  const handleSocialLogin = async (provider: FirebaseProviderId) => {
    setErrorMsg(null);
    setLastAttempt(provider);
    setBusy(provider);
    const res = await connectFirebaseProvider(provider, stats, settings.player1Name, {
      linkIfSignedIn: true,
    });
    if (!res.ok) {
      setBusy(null);
      setErrorMsg(
        res.error ||
          `${provider === 'facebook' ? 'Facebook' : 'Google'} sign-in failed. Please retry.`
      );
      return;
    }

    if (res.redirectStarted) {
      // Capacitor Android redirect flow is navigating out; do not fake success early.
      return;
    }

    setBusy(null);
    if (!res.error) {
      setFirebaseOnline(true);
    } else {
      void checkHealth();
    }
    onAuthenticated({
      mergedStats: res.mergedStats,
      displayName: res.displayName,
      isGuest: false,
      notice: res.linkedExisting
        ? `${provider === 'facebook' ? 'Facebook' : 'Google'} linked! Your Permanent ID & progress are safe.`
        : `Signed in with ${provider === 'facebook' ? 'Facebook' : 'Google'}! Progress synced.`,
    });
  };

  const handleGuestLogin = async () => {
    setErrorMsg(null);
    setLastAttempt('guest');
    setBusy('guest');
    const res = await signInAsGuestFirebase(stats, settings.player1Name);
    setBusy(null);

    onAuthenticated({
      mergedStats: res.mergedStats,
      displayName: res.displayName,
      isGuest: true,
      localGuestOnly: res.localGuestOnly,
      notice: res.localGuestOnly
        ? `Playing as Guest (${res.mergedStats?.uid || stats.uid}) — saved locally. Link Google or Facebook anytime to sync to the cloud.`
        : `Signed in as Guest! Progress saved to Cloud Firestore. Upgrade to Google or Facebook anytime.`,
    });
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden select-none text-white bg-[#0a2d1b]">
      {/* Matching 8 Ball King Pool Lounge Background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url(/assets/pool/hero-table.jpg)' }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#2b1044]/85 via-[#09321e]/70 to-[#04140c]/95" />

      {canGoBack && onBack && (
        <button
          type="button"
          onClick={onBack}
          disabled={busy !== null}
          className="absolute top-3 left-3 z-20 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 border border-white/20 text-xs font-extrabold active:scale-95 transition disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4" />
          Back
        </button>
      )}

      {/* Main Glossy Login Card */}
      <div className="relative z-10 w-[min(94vw,460px)] max-h-[94vh] overflow-y-auto rounded-3xl bg-gradient-to-b from-[#1e1d3f]/95 via-[#132234]/95 to-[#0b1822]/95 border border-amber-300/35 shadow-[0_24px_80px_rgba(0,0,0,0.65)] p-4 sm:p-6 flex flex-col items-center gap-3.5">
        {/* Branding Header */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <img
            src="/assets/pool/8ball-king-logo.jpg"
            alt="8 Ball King"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover ring-2 ring-amber-300/85 shadow-[0_0_28px_rgba(250,204,21,0.45)]"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-b from-yellow-100 via-amber-300 to-amber-500 bg-clip-text text-transparent drop-shadow">
            8 BALL KING
          </h1>
          <div className="flex items-center gap-2 text-[10px] font-bold">
            <span
              className={`px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                firebaseChecking
                  ? 'bg-white/10 border-white/20 text-white/75'
                  : firebaseOnline
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
              }`}
            >
              {firebaseChecking
                ? 'Verifying…'
                : firebaseOnline
                ? 'Firebase Connected'
                : 'Offline Mode'}
            </span>
            {!firebaseChecking && firebaseOnline === false && (
              <button
                type="button"
                onClick={() => void checkHealth()}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/85 active:scale-95 transition"
                title="Retry Firebase connection"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                Retry
              </button>
            )}
            <span className="text-white/60 font-mono">ID: {stats.uid}</span>
          </div>
        </div>

        {/* Subtitle */}
        <p className="text-[11px] sm:text-xs text-white/75 text-center leading-snug max-w-[360px]">
          Sign in to restore your coins, gems, XP, rings, cues, and match history — or play immediately as a Guest.
        </p>

        {/* EXACTLY THREE LOGIN OPTIONS */}
        <div className="w-full flex flex-col gap-2.5">
          {/* 1. Continue with Google */}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleSocialLogin('google')}
            className="w-full h-12 sm:h-13 rounded-2xl bg-gradient-to-b from-white to-slate-100 hover:to-white border border-amber-200/70 shadow-[0_6px_18px_rgba(0,0,0,0.35)] px-4 flex items-center justify-between text-[#182038] font-extrabold text-sm sm:text-[15px] active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-500 via-amber-400 to-sky-500 text-white font-black text-sm flex items-center justify-center shadow-sm">
                G
              </span>
              <span>
                {busy === 'google' ? 'Connecting to Google…' : 'Continue with Google'}
              </span>
            </span>
            {busy === 'google' ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#182038]" />
            ) : stats.linkedProviders?.google ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600/15 border border-emerald-600/30 text-emerald-800 font-black">
                Linked
              </span>
            ) : null}
          </button>

          {/* 2. Continue with Facebook */}
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleSocialLogin('facebook')}
            className="w-full h-12 sm:h-13 rounded-2xl bg-gradient-to-b from-[#2585ff] to-[#145ec4] hover:from-[#3690ff] hover:to-[#1868d8] border border-[#93c5fd]/55 shadow-[0_6px_18px_rgba(24,119,242,0.45)] px-4 flex items-center justify-between text-white font-extrabold text-sm sm:text-[15px] active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-white text-[#1877F2] font-black text-base flex items-center justify-center shadow-sm">
                f
              </span>
              <span>
                {busy === 'facebook' ? 'Connecting to Facebook…' : 'Continue with Facebook'}
              </span>
            </span>
            {busy === 'facebook' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : stats.linkedProviders?.facebook ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-200/40 text-emerald-100 font-black">
                Linked
              </span>
            ) : null}
          </button>

          {/* 3. Play as Guest */}
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleGuestLogin}
            className="w-full h-12 sm:h-13 rounded-2xl bg-gradient-to-b from-emerald-500/90 to-teal-700/95 hover:from-emerald-400 hover:to-teal-600 border border-emerald-200/50 shadow-[0_6px_18px_rgba(16,185,129,0.35)] px-4 flex items-center justify-between text-white font-extrabold text-sm sm:text-[15px] active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-black/25 text-emerald-100 flex items-center justify-center border border-white/20">
                <UserRound className="w-4 h-4" />
              </span>
              <span>{busy === 'guest' ? 'Starting Guest Session…' : 'Play as Guest'}</span>
            </span>
            {busy === 'guest' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <span className="text-[10px] font-bold text-emerald-100/90">Upgrade Anytime</span>
            )}
          </button>
        </div>

        {/* Exact Error Display & Retry */}
        {errorMsg && (
          <div className="w-full rounded-xl bg-rose-950/75 border border-rose-400/50 px-3 py-2 text-[10.5px] font-bold text-rose-100 flex items-start justify-between gap-2">
            <span className="min-w-0 break-words leading-snug">{errorMsg}</span>
            <button
              type="button"
              onClick={() => {
                if (lastAttempt === 'facebook' || lastAttempt === 'google') {
                  void handleSocialLogin(lastAttempt);
                } else if (lastAttempt === 'guest') {
                  void handleGuestLogin();
                } else {
                  void checkHealth();
                }
              }}
              className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/35 hover:bg-rose-500/55 border border-rose-300/50 text-[9.5px] font-black uppercase tracking-wide text-white active:scale-95 transition"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          </div>
        )}

        {/* Trust Footer */}
        <div className="flex items-center gap-1.5 text-[9.5px] text-white/55 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>
            Secured by Firebase ({project.projectId}) · Guest progress upgrades to Google or Facebook without data loss
          </span>
        </div>
      </div>
    </div>
  );
};
