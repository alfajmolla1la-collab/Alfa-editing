import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Trophy,
  Copy,
  Check,
  Shield,
  Coins,
  Gem,
  Settings,
  Star,
  Gift,
  Download,
  Upload,
  History,
  Crown,
  Lock,
  Sparkles,
  RefreshCw,
  LogOut,
  Search,
  CircleDot,
  Users,
  Unlink,
} from 'lucide-react';
import { GameSettings, PlayerStats } from '../../types/pool';
import {
  AVATAR_OPTIONS,
  PROFILE_BANNERS,
  PROFILE_FRAMES,
  SPECIAL_RINGS,
  TOUR_ARENAS,
  TROPHY_MILESTONES,
  xpRequiredForLevel,
} from '../../game/tourCatalog';
import {
  computeGlobalCollectionPower,
  CUE_CATALOG,
  CUE_TIER_META,
  getCueById,
  getEffectiveCueStats,
} from '../../game/cueCatalog';
import { exportProgressJson, formatChips, parseImportedProgress } from '../../services/poolStorage';
import {
  AuthProviderId,
  checkAuthServerHealth,
  exchangeNativeAuthCode,
  fetchAuthProviders,
  fetchAuthStatus,
  getStoredAuthServerUrl,
  isNativeAppRuntime,
  isTrustedOAuthOrigin,
  logoutAuthSession,
  ProviderAvailability,
  recoverAccountByUid,
  requestOAuthUrl,
  setStoredAuthServerUrl,
  syncStatsWithServer,
  unlinkOAuthProvider,
} from '../../services/accountAuth';
import { TableRingBadge } from './TableRingBadge';

interface ProfileTrophyScreenProps {
  stats: PlayerStats;
  settings: GameSettings;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenCues: () => void;
  onUpdateName: (name: string) => void;
  onSelectAvatar: (avatarId: string) => void;
  onSelectBanner?: (bannerId: string) => void;
  onSelectFrame?: (frameId: string) => void;
  onClaimMilestone: (trophiesRequired: number) => void;
  onImportProgress?: (stats: PlayerStats, settings?: Partial<GameSettings>) => void;
  onRestoreMergedStats?: (incoming: Partial<PlayerStats>, sourceLabel: string) => void;
  onEquipRing?: (ringId: string | null) => void;
  onClaimRing?: (ringId: string) => void;
}

export const ProfileTrophyScreen: React.FC<ProfileTrophyScreenProps> = ({
  stats,
  settings,
  onBack,
  onOpenSettings,
  onOpenCues,
  onUpdateName,
  onSelectAvatar,
  onSelectBanner,
  onSelectFrame,
  onClaimMilestone,
  onImportProgress,
  onRestoreMergedStats,
  onEquipRing,
  onClaimRing,
}) => {
  const [tab, setTab] = useState<'profile' | 'rings' | 'trophy_road'>('profile');
  const [copiedUid, setCopiedUid] = useState(false);
  const [customTab, setCustomTab] = useState<'none' | 'avatar' | 'banner' | 'frame'>('none');
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<ProviderAvailability | null>(null);
  const [serverChecking, setServerChecking] = useState(true);
  const [serverUrlInput, setServerUrlInput] = useState(() => getStoredAuthServerUrl());
  const [showServerConfig, setShowServerConfig] = useState(() => isNativeAppRuntime());
  const [authBusy, setAuthBusy] = useState<
    AuthProviderId | 'sync' | 'recover' | 'logout' | 'switch' | 'unlink' | 'retry' | null
  >(null);
  const [authNotice, setAuthNotice] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [authSessionActive, setAuthSessionActive] = useState(false);
  const [activeProvider, setActiveProvider] = useState<AuthProviderId | null>(null);
  const [recoverUidInput, setRecoverUidInput] = useState('');
  const [socialPhotoFailed, setSocialPhotoFailed] = useState(false);
  const [lastFailedAuth, setLastFailedAuth] = useState<{
    provider: AuthProviderId;
    switchAccount?: boolean;
  } | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const oauthOutcomeReceivedRef = useRef(false);
  const applyStatusRef = useRef<
    ((providerHint?: string, preferCloudName?: boolean) => Promise<boolean>) | null
  >(null);

  const applyAuthenticatedStatus = async (
    providerHint?: string,
    preferCloudName?: boolean
  ) => {
    const st = await fetchAuthStatus();
    if (!st.authenticated) return false;
    setAuthSessionActive(true);
    setActiveProvider(st.provider ?? null);
    const label =
      (st.provider ?? providerHint) === 'facebook' ? 'Facebook' : 'Google';
    if (st.restoredStats && onRestoreMergedStats) {
      onRestoreMergedStats(
        {
          ...st.restoredStats,
          linkedProviders: st.linkedProviders ?? st.restoredStats.linkedProviders,
        },
        `${label} account`
      );
      // Immediately back up local richer stats to the linked server record so nothing is ever lost
      const serverMatches = Number(st.restoredStats.matchesPlayed) || 0;
      const serverLevel = Number(st.restoredStats.level) || 1;
      if (stats.matchesPlayed > serverMatches || stats.level > serverLevel) {
        syncStatsWithServer({
          ...stats,
          uid: st.uid || stats.uid,
          linkedProviders: st.linkedProviders ?? stats.linkedProviders,
        }).catch(() => {});
      }
    }
    if (
      st.name &&
      (preferCloudName ||
        !settings.player1Name ||
        settings.player1Name === 'Alfaj' ||
        settings.player1Name === 'Player')
    ) {
      onUpdateName(st.name.slice(0, 14));
    }
    setLastFailedAuth(null);
    setAuthNotice({
      tone: 'ok',
      text: `Signed in with ${label}${st.name ? ` (${st.name})` : ''}! Old account data restored & ID preserved.`,
    });
    return true;
  };
  applyStatusRef.current = applyAuthenticatedStatus;

  const refreshServerConnection = async (showFeedback = false) => {
    setServerChecking(true);
    if (showFeedback) {
      setAuthBusy('retry');
      setAuthNotice(null);
    }
    const health = await checkAuthServerHealth();
    const p = await fetchAuthProviders();
    setProviders(p);
    if (health.ok && p.reachable) {
      const st = await fetchAuthStatus();
      if (st.authenticated) {
        setAuthSessionActive(true);
        setActiveProvider(st.provider ?? null);
        if (st.restoredStats && onRestoreMergedStats) {
          onRestoreMergedStats(
            {
              ...st.restoredStats,
              linkedProviders: st.linkedProviders ?? st.restoredStats.linkedProviders,
            },
            `${st.provider === 'facebook' ? 'Facebook' : 'Google'} cloud sync`
          );
        }
      }
      if (showFeedback) {
        setAuthNotice({
          tone: 'ok',
          text: `Connected to authentication server (${p.apiBaseUrl}).`,
        });
      }
    } else {
      if (!isNativeAppRuntime()) {
        setShowServerConfig(true);
      }
      if (showFeedback) {
        setAuthNotice({
          tone: 'error',
          text: health.error || p.error || 'Could not reach the authentication server. Check your connection and retry.',
        });
      }
    }
    setServerChecking(false);
    if (showFeedback) setAuthBusy(null);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      setServerChecking(true);
      const p = await fetchAuthProviders();
      if (!alive) return;
      setProviders(p);
      setServerChecking(false);
      if (!p.reachable) return;
      const st = await fetchAuthStatus();
      if (!alive) return;
      if (st.authenticated) {
        setAuthSessionActive(true);
        setActiveProvider(st.provider ?? null);
        if (st.restoredStats && onRestoreMergedStats) {
          onRestoreMergedStats(
            {
              ...st.restoredStats,
              linkedProviders: st.linkedProviders ?? st.restoredStats.linkedProviders,
            },
            `${st.provider === 'facebook' ? 'Facebook' : 'Google'} cloud sync`
          );
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [onRestoreMergedStats]);

  // Listen for native Android deep-link return: com.alfa.editorpro://auth-callback?...
  useEffect(() => {
    const onNativeOAuth = async (event: Event) => {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      if (!detail?.url) return;
      try {
        const parsed = new URL(detail.url);
        const provider: AuthProviderId =
          parsed.searchParams.get('provider') === 'facebook' ? 'facebook' : 'google';
        const status = parsed.searchParams.get('status');
        const code = parsed.searchParams.get('code');
        const errText = parsed.searchParams.get('error');
        setAuthBusy(null);
        if (status !== 'ok' || !code) {
          setLastFailedAuth({ provider });
          setAuthNotice({
            tone: 'error',
            text: errText || `${provider === 'facebook' ? 'Facebook' : 'Google'} login did not complete. Please retry.`,
          });
          return;
        }
        const exchanged = await exchangeNativeAuthCode(code);
        if (!exchanged.ok) {
          setLastFailedAuth({ provider });
          setAuthNotice({
            tone: 'error',
            text: exchanged.error || 'Could not complete sign-in. Please retry.',
          });
          return;
        }
        await applyStatusRef.current?.(provider, true);
      } catch {
        setAuthBusy(null);
        setAuthNotice({ tone: 'error', text: 'Invalid sign-in callback received. Please retry.' });
      }
    };
    window.addEventListener('8bk:oauth-callback', onNativeOAuth);
    return () => window.removeEventListener('8bk:oauth-callback', onNativeOAuth);
  }, []);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      if (!event.data || typeof event.data !== 'object') return;
      const msg = event.data as { type?: string; provider?: string; error?: string };
      if (msg.type === 'OAUTH_AUTH_SUCCESS') {
        oauthOutcomeReceivedRef.current = true;
        if (pollTimerRef.current !== null) {
          window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        popupRef.current = null;
        setAuthBusy(null);
        setLastFailedAuth(null);
        const ok = await applyStatusRef.current?.(msg.provider, true);
        if (!ok) {
          const p: AuthProviderId = msg.provider === 'facebook' ? 'facebook' : 'google';
          setLastFailedAuth({ provider: p });
          setAuthNotice({
            tone: 'error',
            text: `${p === 'facebook' ? 'Facebook' : 'Google'} session could not be verified. Please retry login.`,
          });
        }
      } else if (msg.type === 'OAUTH_AUTH_ERROR') {
        oauthOutcomeReceivedRef.current = true;
        if (pollTimerRef.current !== null) {
          window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        popupRef.current = null;
        setAuthBusy(null);
        const p: AuthProviderId = msg.provider === 'facebook' ? 'facebook' : 'google';
        setLastFailedAuth({ provider: p });
        setAuthNotice({
          tone: 'error',
          text: msg.error || 'Login failed. Please check permissions and try again.',
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const handleOAuthConnect = async (
    provider: AuthProviderId,
    opts?: { switchAccount?: boolean }
  ) => {
    const providerLabel = provider === 'facebook' ? 'Facebook' : 'Google';
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    oauthOutcomeReceivedRef.current = false;
    setAuthNotice(null);
    setLastFailedAuth(null);
    setAuthBusy(opts?.switchAccount ? 'switch' : provider);
    const res = await requestOAuthUrl(provider, stats.uid, opts);
    if (!res.url) {
      setAuthBusy(null);
      setLastFailedAuth({ provider, switchAccount: opts?.switchAccount });
      const callbackUrl =
        res.redirectUri ||
        `${providers?.serverOrigin || window.location.origin}/auth/${provider}/callback`;
      if (res.networkError) {
        setShowServerConfig(true);
        setAuthNotice({
          tone: 'error',
          text: res.error || 'Could not reach the authentication server. Check your connection and retry.',
        });
      } else if (res.setupRequired && res.envVars) {
        setAuthNotice({
          tone: 'error',
          text: `${providerLabel} Login needs server secrets ${res.envVars.join(' & ')} and callback URL ${callbackUrl}`,
        });
      } else {
        setAuthNotice({
          tone: 'error',
          text: res.error || 'Sign-in unavailable right now. Please check your connection and retry.',
        });
      }
      return;
    }
    if (res.clientMode === 'native') {
      // Open in system browser so Google/Facebook OAuth works cleanly on Android APK
      window.open(res.url, '_system');
      setAuthBusy(null);
      setAuthNotice({
        tone: 'info',
        text: `Finish ${providerLabel} sign-in in your browser to return to 8 Ball King automatically.`,
      });
      return;
    }
    const popup = window.open(
      res.url,
      `8bk_oauth_${provider}`,
      'width=520,height=660,menubar=no,toolbar=no,status=no'
    );
    if (!popup) {
      setAuthBusy(null);
      setLastFailedAuth({ provider, switchAccount: opts?.switchAccount });
      setAuthNotice({
        tone: 'error',
        text: 'Popup blocked by browser. Please allow popups for this site and tap Retry.',
      });
      return;
    }
    popupRef.current = popup;
    pollTimerRef.current = window.setInterval(async () => {
      if (popup.closed) {
        if (pollTimerRef.current !== null) {
          window.clearInterval(pollTimerRef.current);
          pollTimerRef.current = null;
        }
        popupRef.current = null;
        if (oauthOutcomeReceivedRef.current) return;
        setAuthBusy(null);
        // Re-check session status in case COOP severed window.opener
        const ok = await applyStatusRef.current?.(provider, Boolean(opts?.switchAccount));
        if (!ok && !oauthOutcomeReceivedRef.current) {
          setLastFailedAuth({ provider, switchAccount: opts?.switchAccount });
          setAuthNotice({
            tone: 'error',
            text: `${providerLabel} login was cancelled or did not complete. Tap Retry to try again.`,
          });
        }
      }
    }, 650);
  };

  const handleSyncNow = async () => {
    setAuthBusy('sync');
    setAuthNotice(null);
    const res = await syncStatsWithServer(stats);
    setAuthBusy(null);
    if (res.ok && res.mergedStats && onRestoreMergedStats) {
      onRestoreMergedStats(
        {
          ...res.mergedStats,
          linkedProviders: res.linkedProviders ?? res.mergedStats.linkedProviders,
        },
        'Server sync'
      );
      setAuthNotice({
        tone: 'ok',
        text: 'Progress synced safely with server (Permanent ID, coins, diamonds & cues preserved).',
      });
    } else {
      setAuthNotice({ tone: 'error', text: res.error || 'Could not sync right now.' });
    }
  };

  const handleRecoverByUid = async () => {
    const clean = recoverUidInput.trim();
    if (!clean) {
      setAuthNotice({
        tone: 'error',
        text: 'Enter your Permanent Player ID (e.g., 8BK-12345678) to restore your old account.',
      });
      return;
    }
    setAuthBusy('recover');
    setAuthNotice(null);
    const res = await recoverAccountByUid(clean);
    setAuthBusy(null);
    if (res.found && res.stats && onRestoreMergedStats) {
      onRestoreMergedStats(
        {
          ...res.stats,
          linkedProviders: res.linkedProviders ?? res.stats.linkedProviders,
        },
        `ID ${clean}`
      );
      setAuthNotice({
        tone: 'ok',
        text: `Restored existing account ${clean}! All saved coins, diamonds, cues & match history merged safely.`,
      });
      setRecoverUidInput('');
    } else {
      setAuthNotice({
        tone: 'error',
        text: res.error || `No saved server record found for ${clean}.`,
      });
    }
  };

  const handleLogout = async () => {
    setAuthBusy('logout');
    await logoutAuthSession();
    setAuthBusy(null);
    setAuthSessionActive(false);
    setActiveProvider(null);
    setAuthNotice({
      tone: 'info',
      text: 'Logged out of cloud session. Your local progress stays safe on this device.',
    });
  };

  const handleUnlink = async (provider: AuthProviderId) => {
    setAuthBusy('unlink');
    const res = await unlinkOAuthProvider(provider);
    setAuthBusy(null);
    if (res.ok && onRestoreMergedStats) {
      onRestoreMergedStats({ linkedProviders: res.linkedProviders ?? {} }, `${provider} unlinked`);
      setAuthNotice({
        tone: 'info',
        text: `Disconnected ${provider === 'facebook' ? 'Facebook' : 'Google'}. Your game progress & Player ID were kept.`,
      });
    } else {
      setAuthNotice({ tone: 'error', text: res.error || 'Could not disconnect provider.' });
    }
  };

  const avatar = AVATAR_OPTIONS.find((a) => a.id === stats.avatarId) ?? AVATAR_OPTIONS[0];
  const socialPhoto =
    stats.linkedProviders?.facebook?.avatarUrl ||
    stats.linkedProviders?.google?.avatarUrl ||
    null;
  useEffect(() => {
    setSocialPhotoFailed(false);
  }, [socialPhoto]);
  const banner = PROFILE_BANNERS.find((b) => b.id === stats.bannerId) ?? PROFILE_BANNERS[0];
  const frame = PROFILE_FRAMES.find((f) => f.id === stats.frameId) ?? PROFILE_FRAMES[0];
  const equippedCue = getCueById(stats.equippedCueId);
  const equippedCueLevel = stats.cueLevels[equippedCue.id] ?? 1;
  const equippedCueEff = getEffectiveCueStats(equippedCue, equippedCueLevel);
  const equippedCueTierMeta = CUE_TIER_META[equippedCue.tier];
  const equippedRing = stats.equippedRingId
    ? TOUR_ARENAS.find((a) => a.id === stats.equippedRingId) ??
      SPECIAL_RINGS.find((r) => r.id === stats.equippedRingId) ??
      null
    : null;
  const totalRingCatalog = TOUR_ARENAS.length + SPECIAL_RINGS.length;
  const xpReq = xpRequiredForLevel(stats.level);
  const xpPct = Math.min(100, Math.round((stats.xp / xpReq) * 100));
  const trophyPct = Math.min(100, Math.round((stats.trophies / 1750) * 100));
  const winRate =
    stats.matchesPlayed > 0
      ? ((stats.wins / stats.matchesPlayed) * 100).toFixed(1)
      : '0.0';
  const gcp = computeGlobalCollectionPower(stats.cueLevels);
  const ownedCues = Object.keys(stats.cueLevels).map((id) => getCueById(id));
  const totalLegendary = CUE_CATALOG.filter((c) => c.tier === 'legendary' || c.tier === 'mythic').length;
  const ownedLegendary = ownedCues.filter((c) => c.tier === 'legendary' || c.tier === 'mythic').length;

  const handleExportBackup = () => {
    try {
      const json = exportProgressJson(stats, settings);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `8ball-king-backup-${stats.uid}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupNotice('Backup downloaded successfully.');
    } catch {
      setBackupNotice('Could not export backup.');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportProgress) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedProgress(String(reader.result || ''));
      if (parsed) {
        onImportProgress(parsed.stats, parsed.settings);
        setBackupNotice('Progress restored from backup file.');
      } else {
        setBackupNotice('Invalid backup file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyUid = () => {
    try {
      navigator.clipboard?.writeText(stats.uid);
    } catch {
      // ignore
    }
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1500);
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#1e1e36] text-white overflow-hidden select-none">
      {/* Top Bar matching Screenshot 2 */}
      <header className="h-12 shrink-0 px-2.5 flex items-center justify-between gap-2 bg-gradient-to-b from-[#3d3a64] to-[#262344] border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-lg bg-gradient-to-b from-rose-500 to-red-700 flex items-center justify-center shadow active:scale-95 transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1 bg-black/30 p-0.5 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                tab === 'profile'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setTab('rings')}
              className={`flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                tab === 'rings'
                  ? 'bg-purple-500 text-white shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <CircleDot className="w-3.5 h-3.5" />
              Rings ({stats.rings.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('trophy_road')}
              className={`flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                tab === 'trophy_road'
                  ? 'bg-amber-500 text-[#1e1202] shadow'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Trophy Road
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 border border-amber-400/35 text-[11px] font-mono font-black text-amber-200">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            {formatChips(stats.coins)}
          </div>
          <div
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/40 border border-cyan-400/35 text-[11px] font-mono font-black text-cyan-200"
            title="Diamonds"
          >
            <Gem className="w-3.5 h-3.5 text-cyan-300" />
            {stats.cash}
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center active:scale-95 transition"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
        {tab === 'profile' ? (
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3.5 max-w-[920px] mx-auto">
            {/* Left Identity Card with Banner + Frame + Realistic Avatar */}
            <div className="rounded-2xl bg-[#141428] border border-white/15 overflow-hidden flex flex-col items-center">
              <div
                className="w-full pt-4 pb-3 px-3 flex flex-col items-center relative"
                style={{ background: banner.gradient }}
              >
                <div className="relative mb-2">
                  <button
                    type="button"
                    onClick={() => setCustomTab((v) => (v === 'avatar' ? 'none' : 'avatar'))}
                    className={`w-24 h-24 rounded-2xl border-4 flex items-center justify-center text-4xl font-black overflow-hidden active:scale-95 transition ${frame.borderClass}`}
                    style={{
                      background: `linear-gradient(135deg, ${avatar.bgFrom}, ${avatar.bgTo})`,
                      boxShadow: `0 0 24px ${frame.glow}`,
                    }}
                  >
                    {socialPhoto && !socialPhotoFailed ? (
                      <img
                        src={socialPhoto}
                        alt={settings.player1Name || 'Player'}
                        referrerPolicy="no-referrer"
                        onError={() => setSocialPhotoFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : avatar.imageUrl ? (
                      <img
                        src={avatar.imageUrl}
                        alt={avatar.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      avatar.symbol
                    )}
                  </button>
                  <span className="absolute -bottom-1.5 right-0 px-1.5 py-0.5 rounded bg-sky-500 text-[9px] font-black shadow">
                    Edit
                  </span>
                  {equippedRing && (
                    <TableRingBadge
                      badge={'ringBadge' in equippedRing ? equippedRing.ringBadge : equippedRing.badge}
                      ringColor={equippedRing.ringColor}
                      ringGem={equippedRing.ringGem}
                      rarity={
                        'ringRarity' in equippedRing
                          ? equippedRing.ringRarity
                          : 'rarity' in equippedRing
                          ? equippedRing.rarity
                          : undefined
                      }
                      size="sm"
                      owned
                      equipped
                      animated={settings.animationsEnabled ?? true}
                      className="absolute -top-2 -left-3"
                    />
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/15 text-[8px] font-bold uppercase tracking-wider text-white/90">
                  {banner.name}
                </span>
              </div>

              <div className="w-full p-3 flex flex-col items-center flex-1">
                {/* Customize Quick Tabs */}
                <div className="grid grid-cols-3 gap-1 w-full mb-2.5">
                  {([
                    { id: 'avatar', label: 'Avatars' },
                    { id: 'banner', label: 'Banners' },
                    { id: 'frame', label: 'Frames' },
                  ] as const).map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      onClick={() => setCustomTab((v) => (v === ct.id ? 'none' : ct.id))}
                      className={`py-1 rounded-lg text-[9px] font-black border transition ${
                        customTab === ct.id
                          ? 'bg-amber-400 text-[#1e1202] border-yellow-200'
                          : 'bg-white/[0.06] text-white/80 border-white/10 hover:bg-white/[0.12]'
                      }`}
                    >
                      {ct.label}
                    </button>
                  ))}
                </div>

                {customTab === 'avatar' && (
                  <div className="grid grid-cols-4 gap-1.5 mb-2.5 w-full">
                    {AVATAR_OPTIONS.map((opt) => {
                      const unlocked =
                        !opt.tier || opt.tier === 'starter' || (stats.unlockedAvatarIds ?? []).includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            onSelectAvatar(opt.id);
                            setCustomTab('none');
                          }}
                          title={unlocked ? opt.label : `${opt.label} (Pool Pass)`}
                          className={`relative h-11 rounded-lg border-2 flex items-center justify-center font-black text-base overflow-hidden transition ${
                            opt.id === stats.avatarId ? 'border-amber-300 scale-105' : 'border-white/15'
                          } ${!unlocked ? 'opacity-45 cursor-not-allowed' : ''}`}
                          style={{
                            background: `linear-gradient(135deg, ${opt.bgFrom}, ${opt.bgTo})`,
                          }}
                        >
                          {opt.imageUrl ? (
                            <img
                              src={opt.imageUrl}
                              alt={opt.label}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            opt.symbol
                          )}
                          {!unlocked && (
                            <span className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <Lock className="w-3 h-3 text-amber-300" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {customTab === 'banner' && (
                  <div className="grid grid-cols-2 gap-1.5 mb-2.5 w-full">
                    {PROFILE_BANNERS.map((b) => {
                      const unlocked =
                        b.tier === 'starter' || (stats.unlockedBannerIds ?? []).includes(b.id);
                      const active = b.id === stats.bannerId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          disabled={!unlocked || !onSelectBanner}
                          onClick={() => {
                            onSelectBanner?.(b.id);
                            setCustomTab('none');
                          }}
                          className={`relative h-9 rounded-lg border-2 px-1.5 flex items-center justify-center text-[8px] font-black text-white shadow transition ${
                            active ? 'border-amber-300' : 'border-white/20'
                          } ${!unlocked ? 'opacity-45 cursor-not-allowed' : ''}`}
                          style={{ background: b.gradient }}
                        >
                          <span className="truncate drop-shadow">{b.name}</span>
                          {!unlocked && <Lock className="w-2.5 h-2.5 text-amber-300 ml-0.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {customTab === 'frame' && (
                  <div className="grid grid-cols-2 gap-1.5 mb-2.5 w-full">
                    {PROFILE_FRAMES.map((f) => {
                      const unlocked =
                        f.tier === 'starter' || (stats.unlockedFrameIds ?? []).includes(f.id);
                      const active = f.id === stats.frameId;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={!unlocked || !onSelectFrame}
                          onClick={() => {
                            onSelectFrame?.(f.id);
                            setCustomTab('none');
                          }}
                          className={`relative h-9 rounded-lg border-2 px-1.5 flex items-center justify-center text-[8px] font-black bg-black/50 transition ${f.borderClass} ${
                            active ? 'ring-2 ring-amber-300' : ''
                          } ${!unlocked ? 'opacity-45 cursor-not-allowed' : ''}`}
                          style={{ boxShadow: unlocked ? `0 0 10px ${f.glow}` : undefined }}
                        >
                          <span className="truncate">{f.name}</span>
                          {!unlocked && <Lock className="w-2.5 h-2.5 text-amber-300 ml-0.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <input
                  type="text"
                  maxLength={14}
                  value={settings.player1Name}
                  onChange={(e) => onUpdateName(e.target.value)}
                  aria-label="Player Username"
                  className="w-full text-center font-['Outfit'] text-base font-extrabold rounded-xl bg-white/[0.06] border border-white/15 px-2.5 py-1.5 focus:outline-none focus:border-amber-400 mb-2.5"
                />

                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/25 text-[10px] font-mono text-emerald-200 mb-1 hover:bg-emerald-500/20"
                >
                  <span className="truncate">ID: {stats.uid}</span>
                  {copiedUid ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  )}
                </button>
                <div className="w-full text-center text-[8px] font-bold text-emerald-300/80 mb-1.5">
                  Permanent Player ID · Locked across updates
                </div>
                <div className="w-full px-2.5 py-1 rounded-lg bg-white/[0.04] text-[10px] font-mono text-white/55 mb-2 truncate">
                  SID: {stats.sid}
                </div>
                {/* Equipped Cue Display on Profile */}
                <button
                  type="button"
                  onClick={onOpenCues}
                  className="w-full rounded-xl bg-black/40 border border-amber-400/30 p-2 mb-2 text-left hover:border-amber-300/70 transition active:scale-[0.98]"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[8px] font-black uppercase tracking-wider text-amber-300">
                      Equipped Cue
                    </span>
                    <span
                      className={`text-[7.5px] font-black uppercase px-1 py-0.5 rounded ${equippedCueTierMeta.badgeBg} ${equippedCueTierMeta.badgeText}`}
                    >
                      {equippedCueTierMeta.label} · LV {equippedCueLevel}
                    </span>
                  </div>
                  <div className="text-[10px] font-extrabold text-white truncate mb-1">
                    {equippedCue.name}
                  </div>
                  <div
                    className="w-full h-2.5 flex items-center"
                    style={
                      equippedCue.glowColor
                        ? { filter: `drop-shadow(0 0 6px ${equippedCue.glowColor})` }
                        : undefined
                    }
                  >
                    <div className="w-1 h-1.5 rounded-l-sm shrink-0" style={{ backgroundColor: equippedCue.tipColor }} />
                    <div className="w-1 h-1.5 bg-[#f5e6c4] shrink-0" />
                    <div
                      className="flex-1 h-1.5"
                      style={{
                        background: `linear-gradient(to bottom, ${equippedCue.shaftColor}, ${equippedCue.shaftShade})`,
                      }}
                    />
                    <div className="w-2 h-2 shrink-0" style={{ backgroundColor: equippedCue.collarColor }} />
                    <div
                      className="w-[44%] h-2 rounded-r-sm relative overflow-hidden shrink-0"
                      style={{
                        background: `linear-gradient(to bottom, ${equippedCue.buttPrimary}, ${equippedCue.buttSecondary})`,
                      }}
                    >
                      <div className="absolute left-[30%] inset-y-0 w-1" style={{ backgroundColor: equippedCue.inlayColor }} />
                      <div className="absolute right-0 inset-y-0 w-1.5" style={{ backgroundColor: equippedCue.inlayColor }} />
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mt-1.5 text-[7.5px] font-mono text-white/75 text-center">
                    <span>PWR {equippedCueEff.force}</span>
                    <span>AIM {equippedCueEff.aim}</span>
                    <span>SPN {equippedCueEff.spin}</span>
                    <span>TME {equippedCueEff.time}</span>
                  </div>
                </button>

                <div className="text-[9px] text-white/40 mt-auto">8 Ball King v8.1</div>
              </div>
            </div>

            {/* Right Stats, Rings & Cue Collections */}
            <div className="flex flex-col gap-3">
              {/* Level Progress & Trophies */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#272746] border border-white/10 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                    <span className="flex items-center gap-1 text-sky-300">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      Level Progress
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500 text-white font-black">
                      LV {stats.level}
                    </span>
                  </div>
                  <div className="relative h-4 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-500 to-cyan-300"
                      style={{ width: `${Math.max(4, xpPct)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-black drop-shadow">
                      {stats.xp}/{xpReq} XP
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#272746] border border-white/10 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                    <span className="flex items-center gap-1 text-amber-300">
                      <Trophy className="w-3.5 h-3.5" />
                      Trophies
                    </span>
                    <span className="text-amber-200 font-mono">{stats.trophies}/1750</span>
                  </div>
                  <div className="relative h-4 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-200"
                      style={{ width: `${Math.max(4, trophyPct)}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono font-black drop-shadow">
                      {trophyPct}% Road
                    </span>
                  </div>
                </div>
              </div>

              {/* Complete Profile & Total Winnings Stats Panel */}
              <div className="rounded-xl bg-[#272746] border border-white/10 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-amber-500/15 border border-amber-400/35 p-2">
                  <div className="text-[9px] uppercase font-bold text-amber-200/80">Total Winnings</div>
                  <div className="font-mono font-black text-base text-amber-300">
                    {formatChips(stats.winChips)}
                  </div>
                  <div className="text-[8px] text-white/50 truncate">{stats.winChips.toLocaleString()} coins won</div>
                </div>
                <div className="rounded-lg bg-emerald-500/12 border border-emerald-400/30 p-2">
                  <div className="text-[9px] uppercase font-bold text-emerald-200/80">Current Coins</div>
                  <div className="font-mono font-black text-base text-emerald-300">
                    {formatChips(stats.coins)}
                  </div>
                  <div className="text-[8px] text-white/50 truncate">Separate balance</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/10 p-2">
                  <div className="text-[9px] uppercase font-bold text-white/55">Total Matches</div>
                  <div className="font-mono font-black text-base text-white">
                    {stats.matchesPlayed}
                  </div>
                  <div className="text-[8px] text-white/50">W {stats.wins} / L {stats.losses}</div>
                </div>
                <div className="rounded-lg bg-white/[0.04] border border-white/10 p-2">
                  <div className="text-[9px] uppercase font-bold text-white/55">Win Rate</div>
                  <div className="font-mono font-black text-base text-sky-300">{winRate}%</div>
                  <div className="text-[8px] text-white/50">Best Streak: {stats.bestStreak}</div>
                </div>
              </div>

              {/* Account Linking (Google & Facebook OAuth 2.0) + Old Account Recovery + Backup */}
              <div className="rounded-xl bg-[#181a33] border border-white/15 p-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-white">
                        Account Login & Old Account Recovery
                      </span>
                      <span
                        className={`text-[8.5px] px-1.5 py-0.5 rounded font-black uppercase ${
                          serverChecking
                            ? 'bg-white/10 text-white/70'
                            : providers?.reachable
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/25 text-rose-200'
                        }`}
                      >
                        {serverChecking ? 'Checking…' : providers?.reachable ? 'Server Online' : 'Server Offline'}
                      </span>
                    </div>
                    <div className="text-[10px] text-white/60">
                      Link Google or Facebook to keep your Permanent Player ID, coins, rings, and history safe.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!providers?.reachable && (
                      <button
                        type="button"
                        disabled={authBusy !== null || serverChecking}
                        onClick={() => refreshServerConnection(true)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/45 text-[10px] font-black text-rose-100 active:scale-95 transition disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${serverChecking ? 'animate-spin' : ''}`} />
                        Retry Connection
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={authBusy !== null}
                      onClick={handleSyncNow}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/40 text-[10px] font-black text-indigo-200 active:scale-95 transition disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${authBusy === 'sync' ? 'animate-spin' : ''}`} />
                      Sync
                    </button>
                    <button
                      type="button"
                      disabled={authBusy !== null}
                      onClick={() => handleOAuthConnect(activeProvider ?? 'facebook', { switchAccount: true })}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-[10px] font-black text-sky-200 active:scale-95 transition disabled:opacity-50"
                    >
                      <Users className="w-3 h-3" />
                      Switch Account
                    </button>
                    {authSessionActive && activeProvider && (
                      <button
                        type="button"
                        disabled={authBusy !== null}
                        onClick={() => handleUnlink(activeProvider)}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-black text-white/80 active:scale-95 transition disabled:opacity-50"
                        title="Disconnect social login while keeping your game progress"
                      >
                        <Unlink className="w-3 h-3" />
                        Unlink
                      </button>
                    )}
                    {authSessionActive && (
                      <button
                        type="button"
                        disabled={authBusy !== null}
                        onClick={handleLogout}
                        className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[10px] font-black text-rose-200 active:scale-95 transition disabled:opacity-50"
                      >
                        <LogOut className="w-3 h-3" />
                        Logout
                      </button>
                    )}
                  </div>
                </div>

                {/* Native APK / Offline Server URL Configuration */}
                {(showServerConfig || (!serverChecking && providers && !providers.reachable)) && (
                  <div className="rounded-lg bg-black/30 border border-white/15 p-2 flex flex-col gap-1.5">
                    <div className="text-[9.5px] font-bold text-white/75">
                      Authentication Server URL (HTTPS) — required for Android APK or external access
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="url"
                        placeholder="https://your-published-server.example"
                        value={serverUrlInput}
                        onChange={(e) => setServerUrlInput(e.target.value)}
                        className="flex-1 min-w-[180px] rounded-lg bg-black/45 border border-white/15 px-2.5 py-1 text-[10px] font-mono text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        disabled={authBusy !== null || serverChecking}
                        onClick={() => {
                          const saved = setStoredAuthServerUrl(serverUrlInput);
                          if (!saved.ok) {
                            setAuthNotice({ tone: 'error', text: saved.error || 'Invalid server URL.' });
                            return;
                          }
                          setServerUrlInput(saved.normalized);
                          refreshServerConnection(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/45 text-[10px] font-black text-amber-100 active:scale-95 transition disabled:opacity-50"
                      >
                        Save & Connect
                      </button>
                    </div>
                  </div>
                )}

                {/* Real OAuth Provider Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={authBusy !== null}
                    onClick={() => handleOAuthConnect('google')}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-[11px] font-extrabold active:scale-95 transition disabled:opacity-55"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 shrink-0 rounded-full bg-white text-[#1e1e36] font-black text-[11px] flex items-center justify-center">
                        G
                      </span>
                      <span className="truncate">
                        {stats.linkedProviders?.google
                          ? `Google: ${stats.linkedProviders.google.email || 'Connected'}`
                          : 'Connect Google'}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-[9px] px-1.5 py-0.5 rounded font-black ${
                        stats.linkedProviders?.google
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : !providers?.reachable
                          ? 'bg-rose-500/25 text-rose-200'
                          : providers.google.configured
                          ? 'bg-sky-500/25 text-sky-200'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {stats.linkedProviders?.google
                        ? 'Connected'
                        : !providers
                        ? '…'
                        : !providers.reachable
                        ? 'Offline'
                        : providers.google.configured
                        ? 'Ready'
                        : 'Setup Needed'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={authBusy !== null}
                    onClick={() => handleOAuthConnect('facebook')}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#1877F2]/25 hover:bg-[#1877F2]/40 border border-[#60A5FA]/40 text-[11px] font-extrabold active:scale-95 transition disabled:opacity-55"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 shrink-0 rounded-full bg-[#1877F2] text-white font-black text-[11px] flex items-center justify-center">
                        f
                      </span>
                      <span className="truncate">
                        {stats.linkedProviders?.facebook
                          ? `Facebook: ${stats.linkedProviders.facebook.name || 'Connected'}`
                          : 'Connect Facebook'}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-[9px] px-1.5 py-0.5 rounded font-black ${
                        stats.linkedProviders?.facebook
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : !providers?.reachable
                          ? 'bg-rose-500/25 text-rose-200'
                          : providers.facebook.configured
                          ? 'bg-sky-500/25 text-sky-200'
                          : 'bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {stats.linkedProviders?.facebook
                        ? 'Connected'
                        : !providers
                        ? '…'
                        : !providers.reachable
                        ? 'Offline'
                        : providers.facebook.configured
                        ? 'Ready'
                        : 'Setup Needed'}
                    </span>
                  </button>
                </div>

                {/* Recover Existing Account by Permanent UID + Device Backup/Restore */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-3 h-3 text-white/40 absolute left-2 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Restore old Player ID (UID)"
                      value={recoverUidInput}
                      onChange={(e) => setRecoverUidInput(e.target.value)}
                      className="w-full rounded-lg bg-black/35 border border-white/15 pl-6 pr-2 py-1.5 text-[10px] font-mono text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={authBusy !== null}
                    onClick={handleRecoverByUid}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-400/25 hover:bg-amber-400/40 border border-amber-300/40 text-[10px] font-black text-amber-200 active:scale-95 transition disabled:opacity-50"
                  >
                    Recover
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-[10px] font-black text-sky-200 active:scale-95 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Backup
                  </button>
                  {onImportProgress && (
                    <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10px] font-black text-emerald-200 cursor-pointer active:scale-95 transition">
                      <Upload className="w-3.5 h-3.5" />
                      Restore
                      <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
                    </label>
                  )}
                </div>

                {authNotice && (
                  <div
                    className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold border flex items-center justify-between gap-2 ${
                      authNotice.tone === 'error'
                        ? 'bg-rose-950/60 border-rose-400/45 text-rose-200'
                        : authNotice.tone === 'ok'
                        ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-200'
                        : 'bg-sky-950/50 border-sky-400/40 text-sky-200'
                    }`}
                  >
                    <span className="min-w-0 break-words">{authNotice.text}</span>
                    {authNotice.tone === 'error' && authBusy === null && (
                      <div className="shrink-0 flex items-center gap-1">
                        {!providers?.reachable && (
                          <button
                            type="button"
                            onClick={() => refreshServerConnection(true)}
                            className="px-2 py-1 rounded bg-rose-500/30 hover:bg-rose-500/50 border border-rose-300/50 text-[9px] font-black text-white uppercase tracking-wide active:scale-95 transition"
                          >
                            Retry Connection
                          </button>
                        )}
                        {lastFailedAuth && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOAuthConnect(lastFailedAuth.provider, {
                                switchAccount: lastFailedAuth.switchAccount,
                              })
                            }
                            className="px-2 py-1 rounded bg-amber-500/30 hover:bg-amber-500/50 border border-amber-300/50 text-[9px] font-black text-white uppercase tracking-wide active:scale-95 transition"
                          >
                            Retry Login
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {backupNotice && (
                  <div className="text-[10px] font-bold text-amber-200 px-1">
                    {backupNotice}
                  </div>
                )}
              </div>

              {/* Legendary & Mythic Dragon Cue Collection Spotlight */}
              <div className="rounded-xl bg-gradient-to-r from-fuchsia-950/75 via-rose-950/55 to-indigo-950/75 border border-amber-400/40 p-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold text-amber-200">
                      Dragon, Legendary & Mythic Cues: {ownedLegendary}/{totalLegendary}
                    </div>
                    <div className="text-[10px] text-white/65">
                      Dragon Fire, Ice/Golden/Shadow/Thunder Dragon, Phoenix, Galaxy, Diamond Royal & more ({CUE_CATALOG.length} total)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCues}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#1e1202] text-[10px] font-black shrink-0"
                >
                  View
                </button>
              </div>

              {/* Match History */}
              <div className="rounded-xl bg-[#272746] border border-white/10 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-sky-300" />
                    Recent Match History
                  </span>
                  <span className="text-[10px] font-mono text-white/55">
                    {stats.matchHistory.length} recorded
                  </span>
                </div>
                {stats.matchHistory.length === 0 ? (
                  <div className="text-[10px] text-white/50 py-2 text-center">
                    No completed matches yet. Play a 1M–200M table to record winnings & history!
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 max-h-[150px] overflow-y-auto pr-1">
                    {stats.matchHistory.slice(0, 12).map((h) => (
                      <div
                        key={h.matchId}
                        className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]"
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold truncate">
                            {h.tableName} vs {h.opponentName}
                          </div>
                          <div className="text-[9px] text-white/55">
                            {new Date(h.timestamp).toLocaleDateString()} · Entry {formatChips(h.entryFee)} · Potted {h.ballsPocketed}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-black text-[9px] uppercase ${
                              h.result === 'win'
                                ? 'bg-emerald-500/25 text-emerald-300'
                                : 'bg-rose-500/25 text-rose-300'
                            }`}
                          >
                            {h.result}
                          </span>
                          <div
                            className={`font-mono font-black text-[10px] mt-0.5 ${
                              h.coinsDelta >= 0 ? 'text-amber-300' : 'text-rose-300'
                            }`}
                          >
                            {h.coinsDelta >= 0 ? `+${formatChips(h.coinsDelta)}` : formatChips(h.coinsDelta)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Championship Table Ring Collection */}
              <div className="rounded-xl bg-[#272746] border border-purple-400/25 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-extrabold">Championship Table Rings (Tap to Equip)</span>
                  <span className="text-[10px] font-mono text-amber-300">
                    {stats.rings.length}/{TOUR_ARENAS.length + SPECIAL_RINGS.length} Owned
                  </span>
                </div>
                <div className="flex items-center gap-3 overflow-x-auto pb-1.5 pt-1">
                  {[
                    ...SPECIAL_RINGS.map((r) => ({
                      id: r.id,
                      name: r.name.replace(' Ring', ''),
                      badge: r.badge,
                      ringColor: r.ringColor,
                      ringGem: r.ringGem,
                    })),
                    ...TOUR_ARENAS.map((a) => ({
                      id: a.id,
                      name: a.ringName.replace(' Ring', ''),
                      badge: a.ringBadge,
                      ringColor: a.ringColor,
                      ringGem: a.ringGem,
                    })),
                  ].map((r) => {
                    const owned = stats.rings.includes(r.id);
                    const equipped = stats.equippedRingId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={!owned || !onEquipRing}
                        onClick={() => onEquipRing?.(equipped ? null : r.id)}
                        className="flex flex-col items-center shrink-0 active:scale-95 transition disabled:cursor-default"
                      >
                        <TableRingBadge
                          badge={r.badge}
                          ringColor={r.ringColor}
                          ringGem={r.ringGem}
                          size="md"
                          owned={owned}
                          equipped={equipped}
                        />
                        <span className={`text-[8px] font-bold mt-1 truncate max-w-[58px] ${equipped ? 'text-amber-300' : 'text-white/75'}`}>
                          {equipped ? 'Equipped' : r.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Global Collection Power + Cue Collections */}
              <button
                type="button"
                onClick={onOpenCues}
                className="rounded-xl bg-gradient-to-r from-[#322959] to-[#233252] border border-amber-400/35 p-3 flex items-center justify-between hover:brightness-110 active:scale-[0.99] transition text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-amber-300 to-amber-600 text-[#1e1202] flex flex-col items-center justify-center font-black">
                    <Shield className="w-4 h-4" />
                    <span className="text-[10px] leading-none">{gcp}</span>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold">Global Cue Collection</div>
                    <div className="text-[10px] text-white/65">
                      {ownedCues.length} / {CUE_CATALOG.length} cues unlocked · Tap to customize
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-amber-400 text-[#1e1202] text-[10px] font-black">
                  Open Cues
                </span>
              </button>
            </div>
          </div>
        ) : tab === 'rings' ? (
          /* Dedicated Tournament & Championship Rings Tab */
          <div className="max-w-[900px] mx-auto flex flex-col gap-3">
            <div className="rounded-2xl bg-gradient-to-r from-[#321a52] via-[#1c2345] to-[#3b152a] border border-amber-300/35 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-['Outfit'] text-base sm:text-lg font-black text-amber-200 flex items-center gap-1.5">
                  <Crown className="w-5 h-5 text-amber-300" />
                  Legendary Tournament Ring Collection
                </h2>
                <p className="text-[11px] text-white/75">
                  Win 5 or 6 verified matches on any Fixed Ring Table to unlock & claim permanent jeweled rings.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-black/45 border border-amber-400/40 font-mono text-xs font-black text-amber-300">
                  {stats.rings.length} / {totalRingCatalog} Collected
                </span>
                {stats.equippedRingId && onEquipRing && (
                  <button
                    type="button"
                    onClick={() => onEquipRing(null)}
                    className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-bold"
                  >
                    Unequip
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {[
                ...SPECIAL_RINGS.map((r) => ({
                  id: r.id,
                  name: r.name,
                  badge: r.badge,
                  ringColor: r.ringColor,
                  ringGem: r.ringGem,
                  rarity: r.rarity,
                  requirement: r.source,
                  wins: 0,
                  winsReq: 0,
                })),
                ...TOUR_ARENAS.map((a) => ({
                  id: a.id,
                  name: a.ringName,
                  badge: a.ringBadge,
                  ringColor: a.ringColor,
                  ringGem: a.ringGem,
                  rarity: a.ringRarity,
                  requirement: `${a.ringWinsRequired ?? 5} wins on ${a.name}`,
                  wins: stats.ringWinsByTour[a.id] ?? 0,
                  winsReq: a.ringWinsRequired ?? 5,
                })),
              ].map((ring) => {
                const owned = stats.rings.includes(ring.id);
                const claimable = !owned && (stats.claimableRings ?? []).includes(ring.id);
                const equipped = stats.equippedRingId === ring.id;
                const pct =
                  ring.winsReq > 0 ? Math.min(100, Math.round((ring.wins / ring.winsReq) * 100)) : owned ? 100 : 0;

                return (
                  <div
                    key={ring.id}
                    className={`rounded-2xl border p-3 flex flex-col items-center text-center gap-2 transition ${
                      claimable
                        ? 'bg-amber-500/15 border-yellow-300 shadow-[0_0_20px_rgba(250,204,21,0.35)]'
                        : equipped
                        ? 'bg-purple-500/20 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.28)]'
                        : owned
                        ? 'bg-[#272746] border-purple-300/35'
                        : 'bg-[#1a1b33] border-white/10'
                    }`}
                  >
                    {ring.rarity && (
                      <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-full bg-black/45 border border-white/15 text-amber-200">
                        {ring.rarity}
                      </span>
                    )}
                    <TableRingBadge
                      badge={ring.badge}
                      ringColor={ring.ringColor}
                      ringGem={ring.ringGem}
                      rarity={ring.rarity}
                      size="lg"
                      owned={owned || claimable}
                      equipped={equipped}
                      animated={settings.animationsEnabled ?? true}
                    />
                    <div className="min-w-0 w-full">
                      <div className="text-xs font-extrabold truncate">{ring.name}</div>
                      <div className="text-[9px] text-white/60 mt-0.5">{ring.requirement}</div>
                      {ring.winsReq > 0 && (
                        <div className="mt-1.5 w-full">
                          <div className="flex justify-between text-[9px] font-mono text-amber-200 mb-0.5">
                            <span>Progress</span>
                            <span>
                              {Math.min(ring.wins, ring.winsReq)}/{ring.winsReq}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-black/55 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-amber-400 to-yellow-200"
                              style={{ width: `${Math.max(owned || claimable ? 100 : pct, 4)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {claimable && onClaimRing ? (
                      <button
                        type="button"
                        onClick={() => onClaimRing(ring.id)}
                        className="mt-auto w-full py-1.5 rounded-xl text-[10px] font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-[#1e1202] flex items-center justify-center gap-1 animate-pulse active:scale-95 transition"
                      >
                        <Sparkles className="w-3 h-3" /> Claim Ring
                      </button>
                    ) : owned ? (
                      <button
                        type="button"
                        disabled={!onEquipRing}
                        onClick={() => onEquipRing?.(equipped ? null : ring.id)}
                        className={`mt-auto w-full py-1.5 rounded-xl text-[10px] font-black flex items-center justify-center gap-1 active:scale-95 transition ${
                          equipped
                            ? 'bg-amber-400 text-[#1e1202]'
                            : 'bg-purple-500/45 hover:bg-purple-500/70 text-white'
                        }`}
                      >
                        {equipped && <Check className="w-3 h-3" />}
                        {equipped ? 'Equipped' : 'Select & Equip'}
                      </button>
                    ) : (
                      <span className="mt-auto w-full py-1.5 rounded-xl text-[10px] font-black bg-white/5 text-white/40 flex items-center justify-center gap-1">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Trophy Road Tab */
          <div className="max-w-[780px] mx-auto flex flex-col gap-2.5">
            <div className="rounded-xl bg-[#272746] border border-amber-400/30 p-3 flex items-center justify-between">
              <div>
                <h2 className="font-['Outfit'] text-base font-black text-amber-300">
                  Trophy Road Milestones
                </h2>
                <p className="text-[11px] text-white/65">
                  Win 1v1 matches to earn trophies and unlock rewards
                </p>
              </div>
              <div className="flex items-center gap-1.5 font-mono font-black text-lg text-amber-300">
                <Trophy className="w-5 h-5" />
                {stats.trophies}
              </div>
            </div>

            {TROPHY_MILESTONES.map((m) => {
              const reached = stats.trophies >= m.trophiesRequired;
              const claimed = stats.claimedTrophyMilestones.includes(m.trophiesRequired);
              return (
                <div
                  key={m.trophiesRequired}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${
                    reached
                      ? 'bg-emerald-950/55 border-emerald-400/45'
                      : 'bg-[#272746] border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-black/40 border border-amber-400/40 flex flex-col items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-amber-300" />
                      <span className="text-[10px] font-mono font-black text-amber-200">
                        {m.trophiesRequired}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs font-extrabold">{m.label}</div>
                      <div className="text-[11px] text-white/70 flex items-center gap-2 mt-0.5">
                        <span className="text-amber-300 font-bold">
                          +{formatChips(m.rewardCoins)} Coins
                        </span>
                        <span className="text-emerald-300 font-bold">+{m.rewardCash} Cash</span>
                        {m.rewardCueId && (
                          <span className="text-pink-300 font-bold flex items-center gap-0.5">
                            <Gift className="w-3 h-3" /> Royal Reign Cue
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!reached || claimed}
                    onClick={() => onClaimMilestone(m.trophiesRequired)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black transition ${
                      claimed
                        ? 'bg-white/10 text-white/45 cursor-default'
                        : reached
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e1202] active:scale-95'
                        : 'bg-white/5 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Claimed' : reached ? 'Claim' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
