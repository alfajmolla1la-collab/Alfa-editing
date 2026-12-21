import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Volume2, VolumeX, Gauge, Minus, Plus, RotateCw, X, AlertTriangle, RefreshCw } from 'lucide-react';
import {
  AppScreen,
  BallGroup,
  BallSpeedMode,
  BallState,
  CueDesign,
  GameMode,
  GameSettings,
  LobbyModal,
  MatchHistoryRecord,
  MatchSnapshot,
  PlayerStats,
  ShotRecord,
  SpinOffset,
  TableThemeId,
  TourArena,
} from './types/pool';
import {
  BALL_R,
  BALL_SPEED_CONFIGS,
  BALL_STYLES,
  HEAD_STRING_X,
  RAIL_THICKNESS,
  TABLE_H,
  TABLE_THEMES,
  TABLE_W,
  createInitialRack,
} from './game/poolConstants';
import {
  computeAimPrediction,
  isAnyBallMoving,
  isCuePlacementValid,
  stepPhysics,
  strikeCueBall,
} from './game/poolPhysics';
import {
  getLegalTargetIds,
  getRemainingGroupBalls,
  resolveTurnAfterShot,
} from './game/poolRules';
import { AiShotPlan, planAiShot } from './game/poolAi';
import { PoolTableRenderer } from './game/poolRenderer';
import { PoolEffectsEngine, resolveEffectiveCueEffect } from './game/poolEffects';
import { poolAudio } from './game/poolAudio';
import {
  CUE_CATALOG,
  getCueById,
  getCueUpgradeCost,
  getEffectiveCueStats,
} from './game/cueCatalog';
import {
  AVATAR_OPTIONS,
  DAILY_REWARDS_TABLE,
  POOL_PASS_MAX_XP,
  POOL_PASS_PREMIUM_COST_CASH,
  PROFILE_FRAMES,
  SEASON_PASS_TIERS,
  SPECIAL_RINGS,
  TOUR_ARENAS,
  TROPHY_MILESTONES,
  xpRequiredForLevel,
} from './game/tourCatalog';
import { TableStickerDef } from './game/stickerCatalog';
import {
  clearPendingEscrow,
  formatChips,
  loadPoolSettings,
  loadPoolStats,
  mergePlayerStatsSafely,
  recordPendingEscrow,
  savePoolSettings,
  savePoolStats,
} from './services/poolStorage';
import {
  handleFirebaseRedirectResult,
  hasEnteredAsGuestLocally,
  loadPlayerFromCloud,
  subscribeFirebaseAuth,
  syncPlayerToCloud,
} from './services/firebaseAccountService';
import { auth } from './services/firebaseClient';
import {
  LocalOfflineTransport,
  OnlineMatchStartPayload,
  WebSocketMatchTransport,
} from './services/multiplayerAdapter';
import { SpinControlPopover } from './components/pool/SpinControlPopover';
import { PauseSettingsModal } from './components/pool/PauseSettingsModal';
import { GameOverModal } from './components/pool/GameOverModal';
import { HomeLobbyScreen } from './components/pool/HomeLobbyScreen';
import { LoginScreen } from './components/pool/LoginScreen';
import { MatchLobbyCarousel } from './components/pool/MatchLobbyCarousel';
import { ProfileTrophyScreen } from './components/pool/ProfileTrophyScreen';
import { CueCollectionModal } from './components/pool/CueCollectionModal';
import { ShopModal } from './components/pool/ShopModal';
import { HubTab, MissionsRewardsModal } from './components/pool/MissionsRewardsModal';
import { SpecialMinigamesModal } from './components/pool/SpecialMinigamesModal';
import { TableCollectionModal } from './components/pool/TableCollectionModal';
import { MatchStartModal, MatchStartPhase } from './components/pool/MatchStartModal';
import { ClubsModal } from './components/pool/ClubsModal';
import { InboxModal } from './components/pool/InboxModal';
import { InboxMessageDef } from './game/tourCatalog';

function makeInitials(name: string, fallback: string): string {
  const clean = name.trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function addXpAndLevelUp(stats: PlayerStats, gainXp: number): PlayerStats {
  let xp = stats.xp + gainXp;
  let level = stats.level;
  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
  }
  return { ...stats, xp, level };
}

function validateFreshMatch(snap: MatchSnapshot): string | null {
  if (!snap || !Array.isArray(snap.balls) || snap.balls.length !== 16) {
    return 'Table rack failed to initialize (expected 16 balls).';
  }
  const seen = new Set<number>();
  let hasLiveCue = false;
  for (const b of snap.balls) {
    if (seen.has(b.id) || b.id < 0 || b.id > 15) {
      return 'Invalid ball layout detected during match start.';
    }
    seen.add(b.id);
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
      return 'Corrupted ball coordinates detected during match start.';
    }
    if (b.id === 0 && !b.pocketed) hasLiveCue = true;
  }
  if (!hasLiveCue) return 'Cue ball missing during match start.';
  return null;
}

function createFreshMatch(
  settings: GameSettings,
  opts?: {
    mode?: GameMode;
    tour?: TourArena | null;
    speedOverride?: BallSpeedMode;
    onlineMatch?: OnlineMatchStartPayload | null;
  }
): MatchSnapshot {
  const mode = opts?.mode ?? settings.mode;
  const tour = opts?.tour ?? null;
  const online = opts?.onlineMatch ?? null;
  const isAiMode = !online && (mode === 'vs_ai' || mode === 'offline');
  const isPractice = !online && mode === 'practice';
  const p1Name = settings.player1Name.trim() || 'Alfaj';
  const diffLabel = (tour?.aiDifficulty ?? settings.aiDifficulty).toUpperCase();
  const p2Name = isPractice
    ? 'Practice'
    : tour
    ? `${tour.ringBadge} AI (${diffLabel})`
    : isAiMode
    ? `8 Ball King AI (${diffLabel})`
    : settings.player2Name.trim() || 'Player 2';

  const players: MatchSnapshot['players'] = online
    ? [
        {
          name: online.players.find((p) => p.seat === 0)?.playerName || p1Name,
          group: null,
          avatarColor: '#10B981',
          initials: makeInitials(online.players.find((p) => p.seat === 0)?.playerName || p1Name, 'P1'),
          isAi: false,
        },
        {
          name: online.players.find((p) => p.seat === 1)?.playerName || 'Opponent',
          group: null,
          avatarColor: '#3B82F6',
          initials: makeInitials(online.players.find((p) => p.seat === 1)?.playerName || 'Opponent', 'P2'),
          isAi: false,
        },
      ]
    : [
        {
          name: p1Name,
          group: null,
          avatarColor: '#10B981',
          initials: makeInitials(p1Name, 'P1'),
          isAi: false,
        },
        {
          name: p2Name,
          group: null,
          avatarColor: isAiMode ? '#EF4444' : '#3B82F6',
          initials: isAiMode ? 'AI' : isPractice ? 'PR' : makeInitials(p2Name, 'P2'),
          isAi: isAiMode,
        },
      ];

  return {
    balls: createInitialRack(),
    currentPlayer: 0,
    players,
    tableOpen: true,
    isBreakShot: true,
    ballInHand: true,
    ballInHandBehindLine: true,
    turnCount: 0,
    shotsTaken: 0,
    foulsCommitted: 0,
    pocketedCount: [0, 0],
    bannerMessage: online
      ? online.seat === 0
        ? 'Live Match Started · You break first!'
        : `Live Match Started · Waiting for ${players[0].name} to break`
      : isPractice
      ? 'Practice Mode · Drag felt to aim, pull left bar to shoot'
      : tour
      ? `${tour.name} · Prize ${formatChips(tour.prize)} Coins`
      : 'Break Shot · Place cue ball or pull left bar to break',
    bannerTone: online ? 'good' : 'info',
    gameOver: null,
    entryFee: online?.entryFee ?? tour?.entryFee ?? 0,
    prizeCoins: online?.prize ?? tour?.prize ?? (isAiMode ? 2000 : 0),
    tourId: tour?.id ?? online?.tableId ?? null,
    matchId: online?.roomId ?? `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    speedOverride: opts?.speedOverride,
  };
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

const MiniBallSlot: React.FC<{ ballId: number | null }> = ({ ballId }) => {
  if (ballId === null) {
    return (
      <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-black/55 border border-white/10 shadow-inner shrink-0" />
    );
  }
  const style = BALL_STYLES[ballId];
  return (
    <span
      className="relative w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full shrink-0 flex items-center justify-center border border-black/40 shadow-sm overflow-hidden"
      style={{
        backgroundColor: style.isStripe ? '#F6F6F1' : style.color,
      }}
    >
      {style.isStripe && (
        <span
          className="absolute inset-x-0 h-[56%]"
          style={{ backgroundColor: style.color }}
        />
      )}
      <span className="relative z-10 w-[8px] h-[8px] sm:w-[9px] sm:h-[9px] rounded-full bg-white text-[5.5px] sm:text-[6.5px] font-black text-black flex items-center justify-center leading-none">
        {style.label}
      </span>
    </span>
  );
};

const TrayBall: React.FC<{ ball: BallState }> = ({ ball }) => {
  const style = BALL_STYLES[ball.id];
  return (
    <div
      className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-full shrink-0 flex items-center justify-center border border-black/50 overflow-hidden shadow-[inset_0_-3px_5px_rgba(0,0,0,0.45),0_2px_4px_rgba(0,0,0,0.5)]"
      style={{
        backgroundColor: style.isStripe ? '#F7F7F2' : style.color,
      }}
      title={`Ball ${ball.id}`}
    >
      {style.isStripe && (
        <span
          className="absolute inset-x-0 h-[54%]"
          style={{ backgroundColor: style.color }}
        />
      )}
      <span className="relative z-10 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-white text-[7px] sm:text-[8px] font-extrabold text-zinc-950 flex items-center justify-center leading-none">
        {style.label}
      </span>
      <span className="absolute top-[2px] left-[4px] w-2 h-1 rounded-full bg-white/65 -rotate-30 pointer-events-none" />
    </div>
  );
};

function getDisplaySlots(
  balls: BallState[],
  group: BallGroup | null,
  tableOpen: boolean,
  mode: GameMode
): (number | null)[] {
  if (mode === 'practice' || tableOpen || !group) {
    return [null, null, null, null, null, null, null];
  }
  const rem = getRemainingGroupBalls(balls, group)
    .map((b) => b.id)
    .sort((a, b) => a - b);
  if (rem.length === 0) {
    const eight = balls.find((b) => b.id === 8);
    return [eight && !eight.pocketed ? 8 : null, null, null, null, null, null, null];
  }
  const slots: (number | null)[] = [];
  for (let i = 0; i < 7; i++) slots.push(i < rem.length ? rem[i] : null);
  return slots;
}

const SPEED_CYCLE: BallSpeedMode[] = ['slow', 'normal', 'fast'];

export function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadPoolSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadPoolStats());
  const [screen, setScreen] = useState<AppScreen>(() =>
    hasEnteredAsGuestLocally() || Boolean(auth.currentUser) ? 'HOME_LOBBY' : 'LOGIN'
  );
  const [activeModal, setActiveModal] = useState<LobbyModal>('none');
  const [cueModalFocusId, setCueModalFocusId] = useState<string | null>(null);
  const [settingsOpenFromLobby, setSettingsOpenFromLobby] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<MatchSnapshot>(() =>
    createFreshMatch(loadPoolSettings())
  );
  const [spin, setSpin] = useState<SpinOffset>({ x: 0, y: 0 });
  const [showSpinPopover, setShowSpinPopover] = useState(false);
  const [powerUi, setPowerUi] = useState(0);
  const [isChargingPower, setIsChargingPower] = useState(false);
  const [ballsMovingUi, setBallsMovingUi] = useState(false);
  const [isStartingMatch, setIsStartingMatch] = useState(false);
  const [matchStartState, setMatchStartState] = useState<{
    arena: TourArena;
    phase: MatchStartPhase;
    statusText: string;
    elapsedSec: number;
    isOnline: boolean;
    opponentLabel?: string;
    opponentBadge?: string;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [onlineStatusNote, setOnlineStatusNote] = useState<string | null>(null);
  const [matchElapsedSec, setMatchElapsedSec] = useState<number>(0);
  const aimWheelDraggingRef = useRef<boolean>(false);
  const aimWheelLastYRef = useRef<number>(0);
  const [isPortraitMobile, setIsPortraitMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth && window.innerWidth < 768 : false
  );

  // Live Match Timer (ticks only while PLAYING and pauses automatically when paused/game-over)
  useEffect(() => {
    if (screen !== 'PLAYING' || snapshot.gameOver) return;
    const id = window.setInterval(() => {
      setMatchElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, snapshot.gameOver]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<PoolTableRenderer | null>(null);
  const effectsRef = useRef<PoolEffectsEngine>(new PoolEffectsEngine());
  const transportRef = useRef<LocalOfflineTransport>(new LocalOfflineTransport());
  const wsTransportRef = useRef<WebSocketMatchTransport | null>(null);
  const isStartingMatchRef = useRef<boolean>(false);
  const matchStartTimerRef = useRef<number | null>(null);
  const matchWaitIntervalRef = useRef<number | null>(null);
  const onlineRoomIdRef = useRef<string | null>(null);
  const onlineSeatRef = useRef<0 | 1 | null>(null);
  const activeEscrowRef = useRef<{ matchId: string; entryFee: number; committed: boolean } | null>(null);
  const renderFallbackTriedRef = useRef<boolean>(false);

  const screenRef = useRef<AppScreen>(screen);
  const settingsRef = useRef<GameSettings>(settings);
  const snapshotRef = useRef<MatchSnapshot>(snapshot);
  const spinRef = useRef<SpinOffset>(spin);
  const statsRef = useRef<PlayerStats>(stats);
  const toastTimerRef = useRef<number | null>(null);

  const aimAngleRef = useRef<number>(0);
  const powerRef = useRef<number>(0);
  const activeSpinRef = useRef<SpinOffset>({ x: 0, y: 0 });
  const shotInProgressRef = useRef<boolean>(false);
  const shotElapsedRef = useRef<number>(0);
  const currentTourRef = useRef<TourArena | null>(null);
  const shotRecordRef = useRef<ShotRecord | null>(null);
  const pocketOrderRef = useRef<number>(1);
  const ballInHandValidRef = useRef<boolean>(true);
  const renderTransformRef = useRef({ offsetX: 0, offsetY: 0, scale: 1 });

  const draggingCueBallRef = useRef<boolean>(false);
  const draggingAimRef = useRef<boolean>(false);
  const powerBarStartYRef = useRef<number>(0);
  const powerBarDraggingRef = useRef<boolean>(false);
  const powerBarRef = useRef<HTMLDivElement>(null);

  const spaceChargingRef = useRef<boolean>(false);
  const spaceChargeDirRef = useRef<number>(1);
  const fineAimIntervalRef = useRef<number | null>(null);

  const aiStateRef = useRef<{
    phase: 'idle' | 'thinking' | 'aiming' | 'charging';
    timer: number;
    plan: AiShotPlan | null;
    startAngle: number;
    targetAngle: number;
  }>({
    phase: 'idle',
    timer: 0,
    plan: null,
    startAngle: 0,
    targetAngle: 0,
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const commitStats = useCallback((updater: (prev: PlayerStats) => PlayerStats) => {
    setStats((prev) => {
      const next = updater(prev);
      statsRef.current = next;
      savePoolStats(next);
      return next;
    });
  }, []);

  const bumpMission = useCallback(
    (metric: PlayerStats['missions'][number]['metric'], amount = 1) => {
      commitStats((prev) => ({
        ...prev,
        missions: prev.missions.map((m) =>
          m.metric === metric && !m.claimed
            ? { ...m, progress: Math.min(m.target, m.progress + amount) }
            : m
        ),
      }));
    },
    [commitStats]
  );

  const handleRestoreMergedStats = useCallback(
    (incoming: Partial<PlayerStats>, sourceLabel: string) => {
      commitStats((prev) => mergePlayerStatsSafely(prev, incoming));
      showToast(`Progress synced safely (${sourceLabel}).`);
    },
    [commitStats, showToast]
  );

  const handleClaimRing = useCallback(
    (ringId: string) => {
      const tour = TOUR_ARENAS.find((a) => a.id === ringId);
      const special = SPECIAL_RINGS.find((r) => r.id === ringId);
      const ringName = tour?.ringName ?? special?.name ?? 'Championship Ring';

      let claimedNow = false;
      commitStats((prev) => {
        if (prev.rings.includes(ringId)) return prev; // strict duplicate-claim guard
        if (!(prev.claimableRings ?? []).includes(ringId)) return prev;
        claimedNow = true;
        return addXpAndLevelUp(
          {
            ...prev,
            rings: [...prev.rings, ringId],
            claimableRings: (prev.claimableRings ?? []).filter((id) => id !== ringId),
            equippedRingId: ringId,
            coins: prev.coins + 25000,
            cash: prev.cash + 5,
          },
          250
        );
      });
      if (claimedNow) {
        poolAudio.playWinFanfare();
        effectsRef.current.triggerVictoryCrown(
          settingsRef.current.graphicsQuality,
          Math.max(0, Math.min(1, (settingsRef.current.effectIntensity ?? 85) / 100)),
          settingsRef.current.animationsEnabled ?? true
        );
        showToast(`Claimed ${ringName}! +25K Coins & +5 Diamonds!`);
      }
    },
    [commitStats, showToast]
  );

  // Restore Firebase Authentication & Cloud Firestore profile safely without overwriting richer local progress
  const firebaseLoadedRef = useRef(false);
  const initialAuthHandledRef = useRef(false);
  const firebaseSyncTimerRef = useRef<number | null>(null);
  useEffect(() => {
    let alive = true;

    void handleFirebaseRedirectResult(
      statsRef.current,
      settingsRef.current.player1Name || 'Player'
    ).then((res) => {
      if (!alive || !res) return;
      if (!res.ok) {
        if (res.error) showToast(res.error);
        return;
      }
      firebaseLoadedRef.current = true;
      if (res.mergedStats) {
        commitStats((prev) => mergePlayerStatsSafely(prev, res.mergedStats!));
      }
      if (
        res.displayName &&
        (!settingsRef.current.player1Name ||
          settingsRef.current.player1Name === 'Alfaj' ||
          settingsRef.current.player1Name === 'Player')
      ) {
        updateSettings({ player1Name: res.displayName.slice(0, 14) });
      }
      showToast(
        res.linkedExisting
          ? 'Account linked! Your Permanent ID & progress are preserved.'
          : 'Signed in & cloud progress restored!'
      );
      if (screenRef.current === 'LOGIN') {
        setScreen('HOME_LOBBY');
      }
    });

    const unsubscribe = subscribeFirebaseAuth(async (user) => {
      const isInitial = !initialAuthHandledRef.current;
      initialAuthHandledRef.current = true;
      if (!user) {
        firebaseLoadedRef.current = false;
        return;
      }
      if (isInitial && screenRef.current === 'LOGIN') {
        setScreen('HOME_LOBBY');
      }
      try {
        const cloud = await loadPlayerFromCloud(user);
        if (!alive) return;
        firebaseLoadedRef.current = true;
        if (cloud.stats) {
          commitStats((prev) =>
            mergePlayerStatsSafely(prev, {
              ...cloud.stats!,
              linkedProviders: cloud.linkedProviders,
            })
          );
        } else {
          commitStats((prev) => ({
            ...prev,
            linkedProviders: {
              ...prev.linkedProviders,
              ...cloud.linkedProviders,
            },
          }));
        }
      } catch {
        firebaseLoadedRef.current = false;
      }
    });
    return () => {
      alive = false;
      unsubscribe();
      if (firebaseSyncTimerRef.current !== null) {
        window.clearTimeout(firebaseSyncTimerRef.current);
        firebaseSyncTimerRef.current = null;
      }
    };
  }, [commitStats]);

  // Debounced Cloud Firestore persistence for signed-in Firebase users (skips unauthenticated users & rapid bursts)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !firebaseLoadedRef.current) return;
    if (firebaseSyncTimerRef.current !== null) {
      window.clearTimeout(firebaseSyncTimerRef.current);
    }
    firebaseSyncTimerRef.current = window.setTimeout(() => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      void syncPlayerToCloud(currentUser, stats, settingsRef.current.player1Name || 'Player');
    }, 2500);
  }, [stats]);

  // Sync refs
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // Enforce/request landscape orientation & track portrait resize for mobile browsers
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 768);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    const tryLock = () => {
      try {
        const ori = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
        ori?.lock?.('landscape')?.catch(() => {});
      } catch {
        // Ignore on unsupported browsers (Android APK locks orientation natively in MainActivity)
      }
    };
    tryLock();
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);
  useEffect(() => {
    settingsRef.current = settings;
    poolAudio.configure(settings.soundEnabled, settings.musicEnabled);
    savePoolSettings(settings);
  }, [settings]);
  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);
  useEffect(() => {
    spinRef.current = spin;
  }, [spin]);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.player1Name !== undefined || patch.player2Name !== undefined) {
        setSnapshot((snap) => {
          const isAiMode = next.mode === 'vs_ai' || next.mode === 'offline';
          const isPractice = next.mode === 'practice';
          const p1 = next.player1Name.trim() || 'Alfaj';
          const p2 = isPractice
            ? 'Practice'
            : isAiMode
            ? `8 Ball King AI (${next.aiDifficulty.toUpperCase()})`
            : next.player2Name.trim() || 'Player 2';
          const updated: MatchSnapshot = {
            ...snap,
            players: [
              { ...snap.players[0], name: p1, initials: makeInitials(p1, 'P1') },
              {
                ...snap.players[1],
                name: p2,
                initials: isAiMode ? 'AI' : isPractice ? 'PR' : makeInitials(p2, 'P2'),
              },
            ],
          };
          snapshotRef.current = updated;
          return updated;
        });
      }
      return next;
    });
  }, []);

  const resetAiState = useCallback(() => {
    aiStateRef.current = {
      phase: 'idle',
      timer: 0,
      plan: null,
      startAngle: 0,
      targetAngle: 0,
    };
  }, []);

  const clearMatchTimers = useCallback(() => {
    if (matchStartTimerRef.current) {
      window.clearTimeout(matchStartTimerRef.current);
      matchStartTimerRef.current = null;
    }
    if (matchWaitIntervalRef.current) {
      window.clearInterval(matchWaitIntervalRef.current);
      matchWaitIntervalRef.current = null;
    }
  }, []);

  const refundActiveEscrow = useCallback(
    (reason?: string) => {
      const escrow = activeEscrowRef.current;
      if (!escrow || escrow.committed || escrow.entryFee <= 0) return;
      activeEscrowRef.current = null;
      clearPendingEscrow(escrow.matchId);
      commitStats((prev) => ({
        ...prev,
        coins: prev.coins + escrow.entryFee,
      }));
      if (reason) showToast(reason);
    },
    [commitStats, showToast]
  );

  const commitActiveEscrow = useCallback(() => {
    const escrow = activeEscrowRef.current;
    if (!escrow || escrow.committed) return;
    escrow.committed = true;
    clearPendingEscrow(escrow.matchId);
  }, []);

  const disconnectOnlineRoom = useCallback(() => {
    if (wsTransportRef.current) {
      wsTransportRef.current.disconnect();
      wsTransportRef.current = null;
    }
    onlineRoomIdRef.current = null;
    onlineSeatRef.current = null;
    setOnlineStatusNote(null);
  }, []);

  useEffect(() => {
    return () => {
      clearMatchTimers();
      if (wsTransportRef.current) {
        wsTransportRef.current.disconnect();
        wsTransportRef.current = null;
      }
    };
  }, [clearMatchTimers]);

  const startMatch = useCallback(
    (opts?: {
      mode?: GameMode;
      tour?: TourArena | null;
      speedOverride?: BallSpeedMode;
      onlineMatch?: OnlineMatchStartPayload | null;
    }): boolean => {
      if (isStartingMatchRef.current) return false;
      isStartingMatchRef.current = true;
      setIsStartingMatch(true);

      try {
        poolAudio.unlock();
        const online = opts?.onlineMatch ?? null;
        const targetMode: GameMode = online ? 'local_2p' : opts?.mode ?? settingsRef.current.mode;
        const tour = opts?.tour ?? null;
        const rawFee = online?.entryFee ?? tour?.entryFee ?? 0;
        const safeFee = Number.isFinite(rawFee) && rawFee > 0 ? Math.round(rawFee) : 0;

        // Verify entry requirements BEFORE deducting any coins or touching active state
        if (safeFee > 0 && statsRef.current.coins < safeFee) {
          showToast(`Need ${formatChips(safeFee)} coins to enter. No coins were charged.`);
          isStartingMatchRef.current = false;
          setIsStartingMatch(false);
          return false;
        }

        const requestedTheme = online?.theme ?? tour?.theme ?? settingsRef.current.tableTheme;
        const validTheme: TableThemeId = TABLE_THEMES[requestedTheme] ? requestedTheme : 'royal_purple';

        const nextSettings: GameSettings = {
          ...settingsRef.current,
          mode: targetMode,
          ...(tour || online
            ? {
                tableTheme: validTheme,
                ...(tour ? { aiDifficulty: tour.aiDifficulty } : {}),
              }
            : {}),
          ...(opts?.speedOverride ? { ballSpeed: opts.speedOverride } : {}),
        };

        // Build & validate rack BEFORE charging entry fee
        const fresh = createFreshMatch(nextSettings, {
          mode: targetMode,
          tour: tour ? { ...tour, entryFee: safeFee, theme: validTheme } : null,
          speedOverride: opts?.speedOverride,
          onlineMatch: online,
        });
        const rackError = validateFreshMatch(fresh);
        if (rackError) {
          showToast(`${rackError} No coins were charged.`);
          isStartingMatchRef.current = false;
          setIsStartingMatch(false);
          return false;
        }

        // Deduct fee atomically via pending escrow so a crash before first frame auto-refunds
        if (safeFee > 0) {
          recordPendingEscrow({
            matchId: fresh.matchId,
            tourId: tour?.id ?? online?.tableId ?? '',
            entryFee: safeFee,
            createdAt: Date.now(),
          });
          activeEscrowRef.current = {
            matchId: fresh.matchId,
            entryFee: safeFee,
            committed: false,
          };
          commitStats((prev) => ({
            ...prev,
            activeTourId: tour?.id ?? online?.tableId ?? prev.activeTourId,
            coins: Math.max(0, prev.coins - safeFee),
          }));
        } else {
          activeEscrowRef.current = null;
          if (tour) {
            commitStats((prev) => ({ ...prev, activeTourId: tour.id }));
          }
        }

        currentTourRef.current = tour ? { ...tour, entryFee: safeFee, theme: validTheme } : null;
        onlineRoomIdRef.current = online?.roomId ?? null;
        onlineSeatRef.current = online?.seat ?? null;
        setOnlineStatusNote(null);

        settingsRef.current = nextSettings;
        setSettings(nextSettings);
        snapshotRef.current = fresh;
        setSnapshot(fresh);
        aimAngleRef.current = 0;
        powerRef.current = 0;
        setPowerUi(0);
        setIsChargingPower(false);
        setSpin({ x: 0, y: 0 });
        spinRef.current = { x: 0, y: 0 };
        activeSpinRef.current = { x: 0, y: 0 };
        shotInProgressRef.current = false;
        shotElapsedRef.current = 0;
        shotRecordRef.current = null;
        pocketOrderRef.current = 1;
        ballInHandValidRef.current = true;
        renderFallbackTriedRef.current = false;
        setRenderError(null);
        setMatchElapsedSec(0);
        setBallsMovingUi(false);
        setShowSpinPopover(false);
        setActiveModal('none');
        setSettingsOpenFromLobby(false);
        setMatchStartState(null);
        effectsRef.current.reset();
        resetAiState();
        setScreen('PLAYING');

        window.setTimeout(() => {
          isStartingMatchRef.current = false;
          setIsStartingMatch(false);
        }, 120);
        return true;
      } catch (err) {
        console.error('Failed to start match:', err);
        refundActiveEscrow('Match failed to initialize — entry fee refunded.');
        isStartingMatchRef.current = false;
        setIsStartingMatch(false);
        return false;
      }
    },
    [commitStats, refundActiveEscrow, resetAiState, showToast]
  );

  const handleCancelMatchStart = useCallback(() => {
    clearMatchTimers();
    if (wsTransportRef.current) {
      wsTransportRef.current.cancelQueue();
      wsTransportRef.current = null;
    }
    onlineRoomIdRef.current = null;
    onlineSeatRef.current = null;
    setOnlineStatusNote(null);
    refundActiveEscrow('Match cancelled — entry fee refunded.');
    setMatchStartState(null);
    isStartingMatchRef.current = false;
    setIsStartingMatch(false);
  }, [clearMatchTimers, refundActiveEscrow]);

  const handleSelectArena = useCallback(
    (arena: TourArena) => {
      if (isStartingMatchRef.current || matchStartState) return;
      clearMatchTimers();
      disconnectOnlineRoom();

      const safeFee = Number.isFinite(arena.entryFee) && arena.entryFee > 0 ? Math.round(arena.entryFee) : 0;
      const safeArena: TourArena = {
        ...arena,
        entryFee: safeFee,
        theme: TABLE_THEMES[arena.theme] ? arena.theme : 'royal_purple',
      };

      if (statsRef.current.coins < safeArena.entryFee) {
        setMatchStartState({
          arena: safeArena,
          phase: 'locked',
          statusText: `Need ${formatChips(safeArena.entryFee - statsRef.current.coins)} more coins to enter ${safeArena.name}.`,
          elapsedSec: 0,
          isOnline: false,
        });
        return;
      }

      setMatchStartState({
        arena: safeArena,
        phase: 'confirm',
        statusText: `Review ${safeArena.name} details and tap CONFIRM & PLAY.`,
        elapsedSec: 0,
        isOnline: false,
      });
    },
    [clearMatchTimers, disconnectOnlineRoom, matchStartState]
  );

  const handleConfirmStartMatch = useCallback(
    (arena: TourArena) => {
      if (isStartingMatchRef.current) return;
      clearMatchTimers();
      disconnectOnlineRoom();

      const safeFee = Number.isFinite(arena.entryFee) && arena.entryFee > 0 ? Math.round(arena.entryFee) : 0;
      const safeArena: TourArena = {
        ...arena,
        entryFee: safeFee,
        theme: TABLE_THEMES[arena.theme] ? arena.theme : 'royal_purple',
      };

      if (statsRef.current.coins < safeArena.entryFee) {
        setMatchStartState({
          arena: safeArena,
          phase: 'locked',
          statusText: `Need ${formatChips(safeArena.entryFee - statsRef.current.coins)} more coins to enter ${safeArena.name}.`,
          elapsedSec: 0,
          isOnline: false,
        });
        return;
      }

      setMatchStartState({
        arena: safeArena,
        phase: 'starting',
        statusText: `Checking ${safeArena.name} table & initializing rack…`,
        elapsedSec: 0,
        isOnline: false,
      });

      matchStartTimerRef.current = window.setTimeout(() => {
        matchStartTimerRef.current = null;
        const ok = startMatch({ mode: 'vs_ai', tour: safeArena });
        if (!ok) {
          setMatchStartState({
            arena: safeArena,
            phase: 'error',
            statusText: 'Could not start this table. Check your coin balance and retry (0 coins charged).',
            elapsedSec: 0,
            isOnline: false,
          });
        }
      }, 220);
    },
    [clearMatchTimers, disconnectOnlineRoom, startMatch]
  );

  const executeShotRef = useRef<
    ((angle: number, power01: number, shotSpin: SpinOffset, opts?: { isRemote?: boolean; shotId?: string }) => void) | null
  >(null);

  const handleFindOnlineArena = useCallback(
    (arena: TourArena) => {
      if (isStartingMatchRef.current || wsTransportRef.current?.getIsBusy()) return;
      clearMatchTimers();
      disconnectOnlineRoom();

      const safeFee = Number.isFinite(arena.entryFee) && arena.entryFee > 0 ? Math.round(arena.entryFee) : 0;
      const safeArena: TourArena = {
        ...arena,
        entryFee: safeFee,
        theme: TABLE_THEMES[arena.theme] ? arena.theme : 'royal_purple',
      };

      if (statsRef.current.coins < safeArena.entryFee) {
        showToast(`Need ${formatChips(safeArena.entryFee)} coins for ${safeArena.name}.`);
        return;
      }

      setMatchStartState({
        arena: safeArena,
        phase: 'connecting',
        statusText: 'Connecting to live matchmaking server…',
        elapsedSec: 0,
        isOnline: true,
      });

      matchWaitIntervalRef.current = window.setInterval(() => {
        setMatchStartState((prev) =>
          prev && (prev.phase === 'connecting' || prev.phase === 'searching')
            ? { ...prev, elapsedSec: prev.elapsedSec + 1 }
            : prev
        );
      }, 1000);

      const ws = new WebSocketMatchTransport();
      wsTransportRef.current = ws;

      ws.onRemoteShot((evt) => {
        if (evt.roomId !== onlineRoomIdRef.current) return;
        const snap = snapshotRef.current;
        if (snap.gameOver || shotInProgressRef.current) return;
        if (evt.playerSeat !== snap.currentPlayer) return;
        executeShotRef.current?.(evt.aimAngle, evt.power01, evt.spin, {
          isRemote: true,
          shotId: evt.shotId,
        });
      });

      ws.onEvent((evt) => {
        if (evt.type === 'connecting') {
          setMatchStartState((prev) =>
            prev ? { ...prev, phase: 'connecting', statusText: 'Connecting to live matchmaking server…' } : prev
          );
        } else if (evt.type === 'searching') {
          setMatchStartState((prev) =>
            prev
              ? {
                  ...prev,
                  phase: 'searching',
                  statusText: `Finding compatible ${safeArena.name} opponent (${evt.waitingCount} in queue)…`,
                }
              : prev
          );
        } else if (evt.type === 'match_found') {
          if (statsRef.current.coins < evt.payload.entryFee) {
            ws.cancelQueue();
            clearMatchTimers();
            setMatchStartState({
              arena: safeArena,
              phase: 'error',
              statusText: 'Insufficient coins for this table. Match cancelled (0 coins charged).',
              elapsedSec: 0,
              isOnline: true,
            });
            return;
          }
          setMatchStartState({
            arena: safeArena,
            phase: 'ready_sync',
            statusText: `Opponent ${evt.payload.opponent.playerName} found! Synchronizing both players…`,
            elapsedSec: 0,
            isOnline: true,
            opponentLabel: evt.payload.opponent.playerName,
            opponentBadge: makeInitials(evt.payload.opponent.playerName, 'OP'),
          });
          ws.confirmReady(evt.payload.roomId, statsRef.current.uid);
        } else if (evt.type === 'match_start') {
          clearMatchTimers();
          const ok = startMatch({
            mode: 'local_2p',
            tour: {
              ...safeArena,
              entryFee: evt.payload.entryFee,
              prize: evt.payload.prize,
              theme: TABLE_THEMES[evt.payload.theme] ? evt.payload.theme : safeArena.theme,
            },
            onlineMatch: evt.payload,
          });
          if (!ok) {
            ws.cancelQueue();
            setMatchStartState({
              arena: safeArena,
              phase: 'error',
              statusText: 'Failed to initialize synchronized match. 0 coins were charged.',
              elapsedSec: 0,
              isOnline: true,
            });
          }
        } else if (evt.type === 'match_cancelled' || evt.type === 'timeout' || evt.type === 'error') {
          clearMatchTimers();
          setMatchStartState({
            arena: safeArena,
            phase: evt.type === 'timeout' ? 'timeout' : 'error',
            statusText: evt.type === 'match_cancelled' ? evt.reason : evt.message,
            elapsedSec: 0,
            isOnline: true,
          });
        } else if (evt.type === 'reconnecting') {
          setOnlineStatusNote(`Reconnecting (${evt.attempt}/${evt.maxAttempts})…`);
        } else if (evt.type === 'reconnected') {
          setOnlineStatusNote(null);
          showToast('Connection restored!');
        } else if (evt.type === 'opponent_disconnected') {
          setOnlineStatusNote('Opponent disconnected — waiting up to 20s…');
        } else if (evt.type === 'opponent_reconnected') {
          setOnlineStatusNote(null);
          showToast('Opponent reconnected!');
        } else if (evt.type === 'opponent_left') {
          setOnlineStatusNote(null);
          if (snapshotRef.current.shotsTaken === 0) {
            refundActiveEscrow(`${evt.reason} Entry fee refunded.`);
          } else {
            showToast(evt.reason);
          }
          disconnectOnlineRoom();
          setScreen('HOME_LOBBY');
        }
      });

      ws.joinQueue({
        playerId: statsRef.current.uid,
        playerName: settingsRef.current.player1Name.trim() || 'Player',
        avatarId: statsRef.current.avatarId,
        level: statsRef.current.level,
        tableId: safeArena.id,
        entryFee: safeArena.entryFee,
        theme: safeArena.theme,
        speedMode: settingsRef.current.ballSpeed,
      });
    },
    [clearMatchTimers, disconnectOnlineRoom, refundActiveEscrow, showToast, startMatch]
  );

  const handleRematch = useCallback(() => {
    if (isStartingMatchRef.current) return;
    disconnectOnlineRoom();
    const activeTour = currentTourRef.current;
    if (activeTour) {
      const configuredFee = activeTour.isFixed
        ? activeTour.entryFee
        : statsRef.current.customEntryFeeByTour[activeTour.id] ?? activeTour.entryFee;
      const prize = activeTour.isFixed ? activeTour.prize : configuredFee * 2;
      const nextArena: TourArena = { ...activeTour, entryFee: configuredFee, prize };
      if (statsRef.current.coins < nextArena.entryFee) {
        showToast(`Need ${formatChips(nextArena.entryFee)} coins — launched Free Practice!`);
        startMatch({ mode: 'practice', tour: null });
        return;
      }
      startMatch({ mode: 'vs_ai', tour: nextArena });
      return;
    }
    startMatch({ mode: settingsRef.current.mode, tour: null });
  }, [disconnectOnlineRoom, showToast, startMatch]);

  const executeShot = useCallback(
    (
      angle: number,
      power01: number,
      shotSpin: SpinOffset,
      opts?: { isRemote?: boolean; shotId?: string }
    ) => {
      const snap = snapshotRef.current;
      if (shotInProgressRef.current || snap.gameOver) return;
      if (power01 < 0.04) return;
      if (
        !opts?.isRemote &&
        onlineRoomIdRef.current &&
        snap.currentPlayer !== onlineSeatRef.current
      ) {
        return;
      }

      poolAudio.unlock();
      // First real shot confirms active match even before returning to lobby
      commitActiveEscrow();

      const s = statsRef.current;
      const cfg = settingsRef.current;
      const localSeat = onlineSeatRef.current ?? 0;
      const isLocalHuman = !snap.players[snap.currentPlayer].isAi && (!onlineRoomIdRef.current || snap.currentPlayer === localSeat);

      const equippedCue = getCueById(s.equippedCueId);
      const cueEff = getEffectiveCueStats(equippedCue, s.cueLevels[equippedCue.id] ?? 1);
      const effectiveSpeedMode = snap.speedOverride ?? cfg.ballSpeed;

      const { appliedSpin } = strikeCueBall(snap.balls, angle, power01, shotSpin, {
        speedMode: effectiveSpeedMode,
        cueForceMult: isLocalHuman ? cueEff.forceMult : 1.0,
        cuePowerPercent: isLocalHuman ? cfg.cuePowerPercent : 92,
        cueSpinMult: isLocalHuman ? cueEff.spinMult : 1.0,
      });

      activeSpinRef.current = { ...appliedSpin };
      shotRecordRef.current = {
        firstContactBallId: null,
        pocketedBallIds: [],
        hitRailAfterContact: false,
        scratched: false,
        shooter: snap.currentPlayer,
      };
      shotInProgressRef.current = true;
      shotElapsedRef.current = 0;
      setBallsMovingUi(true);
      setShowSpinPopover(false);

      if (isLocalHuman) {
        if (Math.abs(shotSpin.x) > 0.12 || Math.abs(shotSpin.y) > 0.12) {
          bumpMission('use_spin', 1);
        }
        if (power01 * (cfg.cuePowerPercent / 100) >= 0.78) {
          bumpMission('power_shots', 1);
        }
      }

      if (snap.ballInHand) {
        snap.ballInHand = false;
        snap.ballInHandBehindLine = false;
      }

      poolAudio.playCueStrike(power01);
      const cueBall = snap.balls.find((b) => b.id === 0);
      if (cueBall) {
        const effStyle = resolveEffectiveCueEffect(
          isLocalHuman ? equippedCue : null,
          isLocalHuman ? cfg.cueEffectOverride ?? 'auto' : 'auto'
        );
        effectsRef.current.triggerShot(
          cueBall.x,
          cueBall.y,
          angle,
          power01,
          effStyle,
          cfg.graphicsQuality,
          Math.max(0, Math.min(1, (cfg.effectIntensity ?? 85) / 100)),
          cfg.animationsEnabled ?? true
        );
      }
      if (!opts?.isRemote) {
        const netEvt = {
          roomId: onlineRoomIdRef.current || snap.tourId || 'local-match',
          shotId: opts?.shotId || `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          playerSeat: snap.currentPlayer,
          aimAngle: angle,
          power01,
          spin: shotSpin,
          timestamp: Date.now(),
        };
        if (onlineRoomIdRef.current && wsTransportRef.current) {
          wsTransportRef.current.sendShot(netEvt);
        } else {
          transportRef.current.sendShot(netEvt);
        }
      }

      powerRef.current = 0;
      setPowerUi(0);
      setIsChargingPower(false);
      setSpin({ x: 0, y: 0 });
      spinRef.current = { x: 0, y: 0 };
    },
    [bumpMission, commitActiveEscrow]
  );

  useEffect(() => {
    executeShotRef.current = executeShot;
  }, [executeShot]);

  const finishShotAndResolve = useCallback(() => {
    const prev = snapshotRef.current;
    const record = shotRecordRef.current;
    shotInProgressRef.current = false;
    shotElapsedRef.current = 0;
    shotRecordRef.current = null;
    setBallsMovingUi(false);

    if (!record) return;

    const resolved = resolveTurnAfterShot(prev, record, settingsRef.current.mode);

    // Track pocketed ball missions & stats
    const nonCuePocketed = record.pocketedBallIds.filter((id) => id !== 0).length;
    if (record.shooter === 0 && nonCuePocketed > 0) {
      commitStats((s) => ({ ...s, ballsPocketed: s.ballsPocketed + nonCuePocketed }));
      bumpMission('pocket_balls', nonCuePocketed);
      if (settingsRef.current.mode === 'practice') {
        bumpMission('practice_shots', nonCuePocketed);
      }
    }

    if (resolved.bannerTone === 'foul' && !resolved.gameOver) {
      poolAudio.playFoul();
    }

    if (resolved.gameOver) {
      poolAudio.playWinFanfare();
      commitActiveEscrow();
      const isPractice = settingsRef.current.mode === 'practice';
      const localSeat = onlineSeatRef.current ?? 0;
      const isHumanWin = resolved.gameOver.winner === localSeat;
      const tour = prev.tourId ? TOUR_ARENAS.find((t) => t.id === prev.tourId) ?? null : null;

      let coinsDelta = 0;
      let displayCoinsDelta = 0;
      let trophiesDelta = 0;
      let xpEarned = isPractice ? 60 : isHumanWin ? 140 : 45;
      let ringEarnedName: string | null = null;
      let ringClaimableId: string | null = null;
      let ringProgressText: string | null = null;
      let chestEarned = false;

      const resolvedMatchId = prev.matchId;
      const alreadyProcessed = statsRef.current.processedMatchIds.includes(resolvedMatchId);

      if (!isPractice) {
        if (isHumanWin) {
          coinsDelta = tour ? prev.prizeCoins || tour.prize : Math.max(2000, prev.prizeCoins);
          displayCoinsDelta = coinsDelta;
          trophiesDelta = tour ? tour.trophyWin : 15;
        } else {
          // Entry fee was already deducted at match start in startMatch(); do NOT double-charge wallet!
          coinsDelta = 0;
          displayCoinsDelta = tour ? -(prev.entryFee || tour.entryFee) : 0;
          trophiesDelta = tour ? -tour.trophyLoss : 0;
        }
      } else {
        coinsDelta = 500;
        displayCoinsDelta = 500;
      }

      if (!alreadyProcessed) {
        commitStats((s) => {
          if (s.processedMatchIds.includes(resolvedMatchId)) return s; // strict duplicate guard

          let nextCoins = Math.max(0, s.coins + coinsDelta);
          let nextTrophies = Math.max(0, s.trophies + trophiesDelta);
          let nextTourTrophies = { ...s.tourTrophies };
          let nextRings = [...s.rings];
          let nextClaimableRings = [...(s.claimableRings ?? [])];
          let nextRingWins = { ...s.ringWinsByTour };
          let nextChests = s.chests.map((c) => ({ ...c }));

          if (tour && !isPractice) {
            const curTourT = Math.max(0, (nextTourTrophies[tour.id] ?? 0) + trophiesDelta);
            nextTourTrophies[tour.id] = curTourT;
            const winsReq = tour.ringWinsRequired ?? 5;
            if (isHumanWin) {
              const updatedWins = (nextRingWins[tour.id] ?? 0) + 1;
              nextRingWins[tour.id] = updatedWins;
              if (!nextRings.includes(tour.id) && !nextClaimableRings.includes(tour.id)) {
                if (updatedWins >= winsReq) {
                  nextClaimableRings.push(tour.id);
                  ringEarnedName = tour.ringName;
                  ringClaimableId = tour.id;
                  ringProgressText = `${Math.min(updatedWins, winsReq)}/${winsReq} Wins — Ready to Claim!`;
                } else {
                  ringProgressText = `${updatedWins}/${winsReq} Wins (${winsReq - updatedWins} left)`;
                }
              }
            }
          }

          // Award a Victory Chest in first empty slot on win
          if (isHumanWin && !isPractice) {
            const emptyIdx = nextChests.findIndex((c) => c.empty);
            if (emptyIdx !== -1) {
              nextChests[emptyIdx] = {
                ...nextChests[emptyIdx],
                empty: false,
                unlockAtMs: 0,
                tier: tour && (prev.entryFee || tour.entryFee) >= 50000 ? 'epic' : tour && (prev.entryFee || tour.entryFee) >= 10000 ? 'rare' : 'classic',
              };
              chestEarned = true;
            }
          }

          const nextStreak = isPractice ? s.currentStreak : isHumanWin ? s.currentStreak + 1 : 0;
          const historyEntry: MatchHistoryRecord | null = isPractice
            ? null
            : {
                matchId: resolvedMatchId,
                timestamp: Date.now(),
                tableName: tour?.name ?? 'Quick 1v1',
                mode: settingsRef.current.mode,
                opponentName: resolved.players[1].name,
                result: isHumanWin ? 'win' : 'loss',
                entryFee: prev.entryFee,
                prizeCoins: prev.prizeCoins,
                coinsDelta: displayCoinsDelta,
                ballsPocketed: resolved.pocketedCount[0],
                shotsTaken: resolved.shotsTaken,
                foulsCommitted: resolved.foulsCommitted,
              };

          let updated: PlayerStats = {
            ...s,
            coins: nextCoins,
            trophies: nextTrophies,
            // Separate Total Winnings strictly from balance; only valid completed wins increment it
            winChips: isHumanWin && !isPractice ? s.winChips + Math.max(0, coinsDelta) : s.winChips,
            tourTrophies: nextTourTrophies,
            rings: nextRings,
            claimableRings: nextClaimableRings,
            ringWinsByTour: nextRingWins,
            chests: nextChests,
            matchesPlayed: isPractice ? s.matchesPlayed : s.matchesPlayed + 1,
            wins: isPractice ? s.wins : s.wins + (isHumanWin ? 1 : 0),
            losses: isPractice ? s.losses : s.losses + (isHumanWin ? 0 : 1),
            currentStreak: nextStreak,
            bestStreak: Math.max(s.bestStreak, nextStreak),
            seasonXp: Math.min(POOL_PASS_MAX_XP, s.seasonXp + (isHumanWin ? 95 : 30)),
            matchHistory: historyEntry
              ? [historyEntry, ...s.matchHistory].slice(0, 50)
              : s.matchHistory,
            processedMatchIds: [...s.processedMatchIds, resolvedMatchId].slice(-150),
          };
          updated = addXpAndLevelUp(updated, xpEarned);
          return updated;
        });
      }

      if (isHumanWin) {
        effectsRef.current.triggerVictoryCrown(
          settingsRef.current.graphicsQuality,
          Math.max(0, Math.min(1, (settingsRef.current.effectIntensity ?? 85) / 100)),
          settingsRef.current.animationsEnabled ?? true
        );
      }

      if (!isPractice && !alreadyProcessed) {
        bumpMission('play_matches', 1);
        if (isHumanWin) bumpMission('win_matches', 1);
      }

      resolved.gameOver = {
        ...resolved.gameOver,
        coinsDelta: displayCoinsDelta,
        trophiesDelta,
        xpEarned,
        ringEarnedName,
        ringClaimableId,
        ringProgressText,
        chestEarned,
      };
      snapshotRef.current = resolved;
      setSnapshot(resolved);
      setScreen('GAME_OVER');
      resetAiState();
      return;
    }

    snapshotRef.current = resolved;
    setSnapshot(resolved);
  }, [bumpMission, commitActiveEscrow, commitStats, resetAiState]);

  const clientToTable = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { tx: TABLE_W / 2, ty: TABLE_H / 2 };
    const rect = canvas.getBoundingClientRect();
    const cssX = clientX - rect.left;
    const cssY = clientY - rect.top;
    const { offsetX, offsetY, scale } = renderTransformRef.current;
    return {
      tx: (cssX - offsetX) / (scale || 1) - RAIL_THICKNESS,
      ty: (cssY - offsetY) / (scale || 1) - RAIL_THICKNESS,
    };
  }, []);

  const isHumanTurn = useCallback(() => {
    const snap = snapshotRef.current;
    if (onlineRoomIdRef.current && snap.currentPlayer !== onlineSeatRef.current) return false;
    return (
      screenRef.current === 'PLAYING' &&
      !shotInProgressRef.current &&
      !snap.gameOver &&
      !snap.players[snap.currentPlayer].isAi
    );
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    poolAudio.unlock();
    if (!isHumanTurn()) return;
    if (showSpinPopover) {
      setShowSpinPopover(false);
      return;
    }
    const snap = snapshotRef.current;
    const cue = snap.balls.find((b) => b.id === 0);
    if (!cue || cue.pocketed) return;
    const { tx, ty } = clientToTable(e.clientX, e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Android WebView safety fallback
    }
    if (snap.ballInHand && Math.hypot(tx - cue.x, ty - cue.y) <= BALL_R * 3.0) {
      draggingCueBallRef.current = true;
      return;
    }
    draggingAimRef.current = true;
    aimAngleRef.current = Math.atan2(ty - cue.y, tx - cue.x);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isHumanTurn()) return;
    const snap = snapshotRef.current;
    const cue = snap.balls.find((b) => b.id === 0);
    if (!cue || cue.pocketed) return;
    const { tx, ty } = clientToTable(e.clientX, e.clientY);
    if (draggingCueBallRef.current && snap.ballInHand) {
      const maxX = snap.ballInHandBehindLine ? HEAD_STRING_X - BALL_R : TABLE_W - BALL_R;
      const nx = Math.max(BALL_R, Math.min(maxX, tx));
      const ny = Math.max(BALL_R, Math.min(TABLE_H - BALL_R, ty));
      const valid = isCuePlacementValid(
        snap.balls,
        nx,
        ny,
        snap.ballInHandBehindLine,
        HEAD_STRING_X
      );
      ballInHandValidRef.current = valid;
      if (valid) {
        cue.x = nx;
        cue.y = ny;
      }
      return;
    }
    if (draggingAimRef.current && Math.hypot(tx - cue.x, ty - cue.y) > 8) {
      aimAngleRef.current = Math.atan2(ty - cue.y, tx - cue.x);
    }
  };

  const handleCanvasPointerUp = () => {
    draggingCueBallRef.current = false;
    draggingAimRef.current = false;
  };

  const stopFineAim = useCallback(() => {
    if (fineAimIntervalRef.current !== null) {
      window.clearInterval(fineAimIntervalRef.current);
      fineAimIntervalRef.current = null;
    }
  }, []);

  const startFineAim = useCallback(
    (dir: -1 | 1) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      poolAudio.unlock();
      if (!isHumanTurn()) return;
      stopFineAim();
      const sens = Math.max(0.25, Math.min(2.0, settingsRef.current.aimSensitivity ?? 1.0));
      aimAngleRef.current += dir * 0.0065 * sens;
      fineAimIntervalRef.current = window.setInterval(() => {
        if (!isHumanTurn()) {
          stopFineAim();
          return;
        }
        const liveSens = Math.max(0.25, Math.min(2.0, settingsRef.current.aimSensitivity ?? 1.0));
        aimAngleRef.current += dir * 0.0075 * liveSens;
      }, 45);
    },
    [isHumanTurn, stopFineAim]
  );

  // Aim Wheel vertical thumbwheel control (360° smooth cue rotation on Android touch)
  const handleAimWheelDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    poolAudio.unlock();
    if (!isHumanTurn()) return;
    aimWheelDraggingRef.current = true;
    aimWheelLastYRef.current = e.clientY;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore WebView error
    }
  };

  const handleAimWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!aimWheelDraggingRef.current || !isHumanTurn()) return;
    e.stopPropagation();
    const dy = e.clientY - aimWheelLastYRef.current;
    aimWheelLastYRef.current = e.clientY;
    const sens = Math.max(0.25, Math.min(2.0, settingsRef.current.aimSensitivity ?? 1.0));
    aimAngleRef.current += dy * 0.0042 * sens;
  };

  const handleAimWheelUp = (e: React.PointerEvent<HTMLDivElement>) => {
    aimWheelDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  useEffect(() => () => stopFineAim(), [stopFineAim]);

  const cancelPowerCharge = useCallback(() => {
    powerBarDraggingRef.current = false;
    spaceChargingRef.current = false;
    powerRef.current = 0;
    setPowerUi(0);
    setIsChargingPower(false);
  }, []);

  const handlePowerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    poolAudio.unlock();
    if (!isHumanTurn()) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Android WebView safety fallback
    }
    powerBarDraggingRef.current = true;
    powerBarStartYRef.current = e.clientY;
    powerRef.current = 0;
    setPowerUi(0);
    setIsChargingPower(true);
  };

  const handlePowerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!powerBarDraggingRef.current) return;
    e.stopPropagation();
    const h = powerBarRef.current?.clientHeight || 220;
    const deltaY = e.clientY - powerBarStartYRef.current;
    const maxPull = Math.max(110, h * 0.68);
    const p = Math.max(0, Math.min(1, deltaY / maxPull));
    powerRef.current = p;
    setPowerUi(p);
  };

  const handlePowerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!powerBarDraggingRef.current) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors on WebView
    }
    powerBarDraggingRef.current = false;
    const releasePower = powerRef.current;
    if (releasePower >= 0.05 && isHumanTurn()) {
      executeShot(aimAngleRef.current, releasePower, spinRef.current);
    } else {
      cancelPowerCharge();
    }
  };

  const handlePowerPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    cancelPowerCharge();
  };

  // Keyboard desktop helpers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeModal !== 'none') setActiveModal('none');
        else if (showSpinPopover) setShowSpinPopover(false);
        else if (screenRef.current === 'PLAYING') setScreen('PAUSED');
        else if (screenRef.current === 'PAUSED') setScreen('PLAYING');
        return;
      }
      if (!isHumanTurn()) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        aimAngleRef.current -= 0.032;
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        aimAngleRef.current += 0.032;
      } else if (e.key === ' ' && !spaceChargingRef.current) {
        e.preventDefault();
        spaceChargingRef.current = true;
        spaceChargeDirRef.current = 1;
        setIsChargingPower(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' && spaceChargingRef.current) {
        e.preventDefault();
        spaceChargingRef.current = false;
        const p = powerRef.current;
        if (p >= 0.05 && isHumanTurn()) executeShot(aimAngleRef.current, p, spinRef.current);
        else {
          powerRef.current = 0;
          setPowerUi(0);
          setIsChargingPower(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeModal, executeShot, isHumanTurn, showSpinPopover]);

  // 60 FPS Simulation & Render Loop (only active on PLAYING / PAUSED / GAME_OVER screens)
  const inTableView = screen === 'PLAYING' || screen === 'PAUSED' || screen === 'GAME_OVER';
  useEffect(() => {
    if (!inTableView) return;
    if (!rendererRef.current) rendererRef.current = new PoolTableRenderer();
    const renderer = rendererRef.current;

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const wrap = canvasWrapRef.current;
      if (!canvas || !wrap) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w < 10 || h < 10) return;
      const dpr =
        settingsRef.current.graphicsQuality === 'fallback'
          ? 1
          : Math.min(2, window.devicePixelRatio || 1);
      const nextW = Math.round(w * dpr);
      const nextH = Math.round(h * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    const ro = new ResizeObserver(resizeCanvas);
    if (canvasWrapRef.current) ro.observe(canvasWrapRef.current);
    resizeCanvas();

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.034, Math.max(0.001, rawDt));

      const snap = snapshotRef.current;
      const cfg = settingsRef.current;
      const curScreen = screenRef.current;
      const effectiveSpeed = snap.speedOverride ?? cfg.ballSpeed;

      if (spaceChargingRef.current && isHumanTurn()) {
        let nextP = powerRef.current + spaceChargeDirRef.current * dt * 0.95;
        if (nextP >= 1) {
          nextP = 1;
          spaceChargeDirRef.current = -1;
        } else if (nextP <= 0.08) {
          nextP = 0.08;
          spaceChargeDirRef.current = 1;
        }
        powerRef.current = nextP;
        setPowerUi(nextP);
      }

      if (curScreen === 'PLAYING' && shotInProgressRef.current) {
        shotElapsedRef.current += dt;
        const events = stepPhysics(
          snap.balls,
          dt,
          shotRecordRef.current,
          activeSpinRef.current,
          () => pocketOrderRef.current++,
          effectiveSpeed
        );
        const activeCueForFx = getCueById(statsRef.current.equippedCueId);
        const fxStyle = resolveEffectiveCueEffect(activeCueForFx, cfg.cueEffectOverride ?? 'auto');
        const fxIntensity = Math.max(0, Math.min(1, (cfg.effectIntensity ?? 85) / 100));
        const fxEnabled = cfg.animationsEnabled ?? true;

        if (events.ballCollisions > 0) {
          poolAudio.playBallHit(events.maxBallImpactSpeed);
          const cueBall = snap.balls.find((b) => b.id === 0);
          if (cueBall) {
            effectsRef.current.triggerCollision(
              cueBall.x,
              cueBall.y,
              events.maxBallImpactSpeed,
              fxStyle,
              cfg.graphicsQuality,
              fxIntensity,
              fxEnabled
            );
          }
        }
        if (events.railHits > 0) poolAudio.playRailHit(events.maxRailImpactSpeed);
        if (events.pocketedThisStep.length > 0) {
          poolAudio.playPocketDrop();
          for (const pid of events.pocketedThisStep) {
            const pb = snap.balls.find((b) => b.id === pid);
            if (pb) {
              effectsRef.current.triggerPocket(
                pb.sinkPocketX || pb.x,
                pb.sinkPocketY || pb.y,
                pid === 8,
                fxStyle,
                cfg.graphicsQuality,
                fxIntensity,
                fxEnabled
              );
            }
          }
          setSnapshot((prev) => ({ ...prev, balls: [...prev.balls] }));
        }
        // Stuck-ball safety guard: prevent any turn from hanging indefinitely on micro-oscillation
        if (shotElapsedRef.current > 7.5) {
          let maxSpd = 0;
          for (const b of snap.balls) {
            if (!b.pocketed) {
              const spd = Math.hypot(b.vx, b.vy);
              if (spd > maxSpd) maxSpd = spd;
            }
          }
          if (maxSpd < 22) {
            for (const b of snap.balls) {
              b.vx = 0;
              b.vy = 0;
            }
            activeSpinRef.current = { x: 0, y: 0 };
          }
        }
        if (!isAnyBallMoving(snap.balls)) finishShotAndResolve();
      }

      // AI Opponent Turn State Machine
      const activePlayer = snap.players[snap.currentPlayer];
      if (
        curScreen === 'PLAYING' &&
        !shotInProgressRef.current &&
        !snap.gameOver &&
        activePlayer.isAi
      ) {
        const ai = aiStateRef.current;
        if (ai.phase === 'idle') {
          ai.phase = 'thinking';
          ai.timer = 0;
          ai.plan = null;
        } else if (ai.phase === 'thinking') {
          ai.timer += dt;
          if (ai.timer >= 0.65) {
            const legalIds = getLegalTargetIds(
              snap.balls,
              activePlayer.group,
              snap.tableOpen,
              cfg.mode
            );
            const plan = planAiShot(snap.balls, legalIds, cfg.aiDifficulty, snap.isBreakShot);
            ai.plan = plan;
            ai.startAngle = aimAngleRef.current;
            ai.targetAngle = plan.angle;
            ai.timer = 0;
            ai.phase = 'aiming';
          }
        } else if (ai.phase === 'aiming' && ai.plan) {
          ai.timer += dt;
          const dur = 0.58;
          const t = Math.min(1, ai.timer / dur);
          const ease = 1 - Math.pow(1 - t, 3);
          aimAngleRef.current =
            ai.startAngle + shortestAngleDiff(ai.startAngle, ai.targetAngle) * ease;
          if (t >= 1) {
            ai.timer = 0;
            ai.phase = 'charging';
          }
        } else if (ai.phase === 'charging' && ai.plan) {
          ai.timer += dt;
          const dur = 0.42;
          const t = Math.min(1, ai.timer / dur);
          powerRef.current = ai.plan.power * t;
          if (t >= 1) {
            const shotAngle = ai.plan.angle;
            const shotPower = ai.plan.power;
            resetAiState();
            executeShot(shotAngle, shotPower, { x: 0, y: 0 });
          }
        }
      } else if (aiStateRef.current.phase !== 'idle') {
        resetAiState();
      }

      resizeCanvas();
      const canvas = canvasRef.current;
      if (canvas) {
        try {
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D graphics unavailable on this device.');
          const dpr =
            cfg.graphicsQuality === 'fallback'
              ? 1
              : Math.min(2, window.devicePixelRatio || 1);
          const vw = canvas.width / dpr;
          const vh = canvas.height / dpr;
          if (vw > 10 && vh > 10) {
            ctx.save();
            ctx.scale(dpr, dpr);

            const legalIds = getLegalTargetIds(
              snap.balls,
              activePlayer.group,
              snap.tableOpen,
              cfg.mode
            );
            const showCue =
              curScreen === 'PLAYING' && !shotInProgressRef.current && !snap.gameOver;
            const prediction =
              showCue && cfg.showAimGuide
                ? computeAimPrediction(snap.balls, aimAngleRef.current, legalIds)
                : null;

            const cueDesign = getCueById(statsRef.current.equippedCueId);
            const cueLevel = statsRef.current.cueLevels[cueDesign.id] ?? 1;
            const cueEff = getEffectiveCueStats(cueDesign, cueLevel);

            const eqId = statsRef.current.equippedRingId;
            const eqRingColor = eqId
              ? SPECIAL_RINGS.find((r) => r.id === eqId)?.ringColor ??
                TOUR_ARENAS.find((a) => a.id === eqId)?.ringColor ??
                null
              : null;

            const safeTheme: TableThemeId = TABLE_THEMES[cfg.tableTheme]
              ? cfg.tableTheme
              : 'royal_purple';

            const fxStyleRender = resolveEffectiveCueEffect(cueDesign, cfg.cueEffectOverride ?? 'auto');
            const fxIntensityRender = Math.max(0, Math.min(1, (cfg.effectIntensity ?? 85) / 100));
            const fxEnabledRender = cfg.animationsEnabled ?? true;
            effectsRef.current.step(
              dt,
              snap.balls,
              fxStyleRender,
              cfg.graphicsQuality,
              fxIntensityRender,
              fxEnabledRender
            );

            const transform = renderer.render(ctx, vw, vh, {
              balls: snap.balls,
              themeId: safeTheme,
              quality: cfg.graphicsQuality,
              aimAngle: aimAngleRef.current,
              power01: powerRef.current,
              spin: spinRef.current,
              showCue,
              showAimGuide: cfg.showAimGuide,
              prediction,
              ballInHand: curScreen === 'PLAYING' && snap.ballInHand && !activePlayer.isAi,
              ballInHandBehindLine: snap.ballInHandBehindLine,
              ballInHandValid: ballInHandValidRef.current,
              aiAnimating: activePlayer.isAi && showCue,
              cueDesign,
              aimLengthMult: activePlayer.isAi ? 1 : cueEff.aimLengthMult,
              stickerId: statsRef.current.selectedStickerId,
              equippedRingColor: eqRingColor,
              timeSec: now / 1000,
              effects: effectsRef.current,
              animationsEnabled: fxEnabledRender,
              effectIntensity: cfg.effectIntensity ?? 85,
              cueEffectOverride: cfg.cueEffectOverride ?? 'auto',
            });
            renderTransformRef.current = transform;
            ctx.restore();

            // First valid painted frame confirms match rendered cleanly
            if (curScreen === 'PLAYING' && activeEscrowRef.current && !activeEscrowRef.current.committed) {
              commitActiveEscrow();
            }
          }
        } catch (err) {
          console.error('Table render error:', err);
          if (!renderFallbackTriedRef.current && settingsRef.current.graphicsQuality !== 'fallback') {
            renderFallbackTriedRef.current = true;
            updateSettings({ graphicsQuality: 'fallback' });
            showToast('Switched to compatibility graphics mode.');
          } else {
            refundActiveEscrow('Display error — entry fee refunded.');
            setRenderError(
              err instanceof Error ? err.message : 'Unable to display the pool table on this device.'
            );
            return;
          }
        }
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [commitActiveEscrow, executeShot, finishShotAndResolve, inTableView, isHumanTurn, refundActiveEscrow, resetAiState, showToast, updateSettings]);

  // Lobby reward & progression handlers
  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyReady = stats.lastDailyClaimDate !== todayStr;
  const claimableMissions = useMemo(
    () => stats.missions.filter((m) => !m.claimed && m.progress >= m.target).length,
    [stats.missions]
  );

  const handleOpenChest = (slotIndex: number) => {
    const chest = stats.chests[slotIndex];
    if (!chest || chest.empty) {
      showToast('Win a 1v1 match to earn a Victory Chest!');
      return;
    }
    const now = Date.now();
    if (chest.unlockAtMs === 0) {
      commitStats((prev) => ({
        ...prev,
        chests: prev.chests.map((c) =>
          c.slotIndex === slotIndex
            ? { ...c, unlockAtMs: now + 8000 } // brisk 8s unlock so players enjoy instant gratification
            : c
        ),
      }));
      showToast('Chest unlocking! Ready in 8 seconds');
      return;
    }
    if (chest.unlockAtMs > now) {
      const rem = Math.ceil((chest.unlockAtMs - now) / 1000);
      showToast(`Unlocks in ${rem}s...`);
      return;
    }
    const bonusCoins = chest.tier === 'epic' ? 18000 : chest.tier === 'rare' ? 8500 : 3500;
    const bonusCash = chest.tier === 'epic' ? 6 : chest.tier === 'rare' ? 3 : 1;
    commitStats((prev) => {
      const updated = addXpAndLevelUp(
        {
          ...prev,
          coins: prev.coins + bonusCoins,
          cash: prev.cash + bonusCash,
          chests: prev.chests.map((c) =>
            c.slotIndex === slotIndex ? { ...c, empty: true, unlockAtMs: 0 } : c
          ),
        },
        90
      );
      return updated;
    });
    poolAudio.playWinFanfare();
    showToast(`Opened Chest: +${formatChips(bonusCoins)} Coins & +${bonusCash} Cash!`);
  };

  const handleClaimMission = (missionId: string) => {
    const m = stats.missions.find((x) => x.id === missionId);
    if (!m || m.claimed || m.progress < m.target) return;
    commitStats((prev) =>
      addXpAndLevelUp(
        {
          ...prev,
          coins: prev.coins + m.rewardCoins,
          cash: prev.cash + m.rewardCash,
          seasonXp: Math.min(POOL_PASS_MAX_XP, prev.seasonXp + (m.period === 'weekly' ? 160 : 85)),
          missions: prev.missions.map((x) =>
            x.id === missionId ? { ...x, claimed: true } : x
          ),
        },
        m.rewardXp
      )
    );
    poolAudio.playWinFanfare();
    showToast(`Mission Reward: +${formatChips(m.rewardCoins)} Coins!`);
  };

  const handleClaimDaily = () => {
    if (!dailyReady) return;
    const row = DAILY_REWARDS_TABLE[(stats.dailyStreakDay - 1) % DAILY_REWARDS_TABLE.length];
    commitStats((prev) =>
      addXpAndLevelUp(
        {
          ...prev,
          coins: prev.coins + row.coins,
          cash: prev.cash + row.cash,
          lastDailyClaimDate: todayStr,
          dailyStreakDay: prev.dailyStreakDay >= 7 ? 1 : prev.dailyStreakDay + 1,
        },
        100
      )
    );
    poolAudio.playWinFanfare();
    showToast(`Day ${row.day} Claimed: +${formatChips(row.coins)} Coins & +${row.cash} Cash!`);
  };

  const handleUnlockPremiumPass = () => {
    if (stats.poolPassPremium || stats.cash < POOL_PASS_PREMIUM_COST_CASH) return;
    commitStats((prev) => ({
      ...prev,
      cash: prev.cash - POOL_PASS_PREMIUM_COST_CASH,
      poolPassPremium: true,
    }));
    poolAudio.playWinFanfare();
    showToast('Pool Pass Premium Unlocked! Claim Legendary cues & stickers!');
  };

  const handleClaimSeasonTier = (tierNum: number, track: 'free' | 'premium') => {
    const tier = SEASON_PASS_TIERS.find((t) => t.tier === tierNum);
    if (!tier || stats.seasonXp < tier.xpNeeded) return;
    if (track === 'free') {
      if (stats.seasonClaimedTiers.includes(tierNum)) return;
      commitStats((prev) => ({
        ...prev,
        coins: prev.coins + tier.coins,
        cash: prev.cash + tier.cash,
        seasonClaimedTiers: [...prev.seasonClaimedTiers, tierNum],
        ...(tier.freeCueId ? { cueLevels: { ...prev.cueLevels, [tier.freeCueId]: prev.cueLevels[tier.freeCueId] ?? 1 } } : {}),
        ...(tier.freeStickerId
          ? { unlockedStickerIds: Array.from(new Set([...prev.unlockedStickerIds, tier.freeStickerId])) }
          : {}),
      }));
      poolAudio.playWinFanfare();
      showToast(`Pool Pass Tier ${tierNum} Free Claimed!`);
    } else {
      if (!stats.poolPassPremium || stats.seasonPremiumClaimedTiers.includes(tierNum)) return;
      commitStats((prev) => ({
        ...prev,
        coins: prev.coins + tier.premiumCoins,
        cash: prev.cash + tier.premiumCash,
        seasonPremiumClaimedTiers: [...prev.seasonPremiumClaimedTiers, tierNum],
        ...(tier.premiumCueId
          ? { cueLevels: { ...prev.cueLevels, [tier.premiumCueId]: prev.cueLevels[tier.premiumCueId] ?? 1 } }
          : {}),
        ...(tier.premiumStickerId
          ? { unlockedStickerIds: Array.from(new Set([...prev.unlockedStickerIds, tier.premiumStickerId])) }
          : {}),
        ...(tier.premiumRingId
          ? {
              rings: Array.from(new Set([...prev.rings, tier.premiumRingId])),
              equippedRingId: tier.premiumRingId,
            }
          : {}),
        ...(tier.premiumAvatarId
          ? {
              unlockedAvatarIds: Array.from(
                new Set([...(prev.unlockedAvatarIds ?? []), tier.premiumAvatarId])
              ),
              avatarId: tier.premiumAvatarId,
            }
          : {}),
        ...(tier.premiumBannerId
          ? {
              unlockedBannerIds: Array.from(
                new Set([...(prev.unlockedBannerIds ?? []), tier.premiumBannerId])
              ),
              bannerId: tier.premiumBannerId,
            }
          : {}),
        ...(tier.premiumFrameId
          ? {
              unlockedFrameIds: Array.from(
                new Set([...(prev.unlockedFrameIds ?? []), tier.premiumFrameId])
              ),
              frameId: tier.premiumFrameId,
            }
          : {}),
        ...(tier.premiumTableSkin
          ? {
              unlockedTableSkins: Array.from(
                new Set([...(prev.unlockedTableSkins ?? ['royal_purple', 'emerald', 'tour_blue']), tier.premiumTableSkin])
              ),
            }
          : {}),
      }));
      poolAudio.playWinFanfare();
      showToast(
        tier.premiumRingId
          ? `Pool Pass Tier ${tierNum}: Unlocked & Equipped Table Ring & Cosmetics!`
          : tier.premiumAvatarId || tier.premiumBannerId || tier.premiumFrameId
          ? `Pool Pass Tier ${tierNum}: Unlocked New Profile Cosmetics!`
          : `Pool Pass Tier ${tierNum} Premium Claimed!`
      );
    }
  };

  const handleBuyCue = (cue: CueDesign) => {
    if (cue.id in stats.cueLevels) return;
    if (cue.priceCash > 0 && stats.cash < cue.priceCash) return;
    if (cue.priceCash === 0 && stats.coins < cue.priceCoins) return;
    commitStats((prev) => ({
      ...prev,
      cash: prev.cash - cue.priceCash,
      coins: prev.coins - cue.priceCoins,
      cueLevels: { ...prev.cueLevels, [cue.id]: 1 },
      equippedCueId: cue.id,
    }));
    poolAudio.playWinFanfare();
    showToast(`Unlocked & Equipped ${cue.name}!`);
  };

  const handleUpgradeCue = (cue: CueDesign) => {
    const curLvl = stats.cueLevels[cue.id];
    if (!curLvl || curLvl >= cue.maxLevel) return;
    const cost = getCueUpgradeCost(cue, curLvl);
    if (stats.coins < cost) return;
    commitStats((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      cueLevels: { ...prev.cueLevels, [cue.id]: curLvl + 1 },
    }));
    poolAudio.playPocketDrop();
    showToast(`${cue.name} upgraded to LV ${curLvl + 1}!`);
  };

  const handleClaimMilestone = (trophiesReq: number) => {
    const m = TROPHY_MILESTONES.find((x) => x.trophiesRequired === trophiesReq);
    if (!m || stats.trophies < m.trophiesRequired || stats.claimedTrophyMilestones.includes(trophiesReq))
      return;
    commitStats((prev) => ({
      ...prev,
      coins: prev.coins + m.rewardCoins,
      cash: prev.cash + m.rewardCash,
      claimedTrophyMilestones: [...prev.claimedTrophyMilestones, trophiesReq],
      ...(m.rewardCueId ? { cueLevels: { ...prev.cueLevels, [m.rewardCueId]: 1 } } : {}),
    }));
    poolAudio.playWinFanfare();
    showToast(`Trophy Road Claimed: +${formatChips(m.rewardCoins)} Coins!`);
  };

  const handleOpenSurpriseChest = (cashCost: number) => {
    if (stats.cash < cashCost) return;
    const locked = CUE_CATALOG.filter((c) => !(c.id in stats.cueLevels));
    const pick = locked.length > 0 ? locked[Math.floor(Math.random() * Math.min(35, locked.length))] : null;
    commitStats((prev) => ({
      ...prev,
      cash: prev.cash - cashCost,
      coins: prev.coins + 5000,
      ...(pick ? { cueLevels: { ...prev.cueLevels, [pick.id]: 1 } } : {}),
    }));
    poolAudio.playWinFanfare();
    showToast(pick ? `Unlocked ${pick.name} + 5K Coins!` : 'Bonus +5K Coins!');
  };

  const pocketedTrayBalls = useMemo(
    () =>
      snapshot.balls
        .filter((b) => b.id !== 0 && b.pocketed)
        .sort((a, b) => a.pocketOrder - b.pocketOrder),
    [snapshot.balls]
  );

  const p1Slots = useMemo(
    () =>
      getDisplaySlots(
        snapshot.balls,
        snapshot.players[0].group,
        snapshot.tableOpen,
        settings.mode
      ),
    [snapshot.balls, snapshot.players, snapshot.tableOpen, settings.mode]
  );
  const p2Slots = useMemo(
    () =>
      getDisplaySlots(
        snapshot.balls,
        snapshot.players[1].group,
        snapshot.tableOpen,
        settings.mode
      ),
    [snapshot.balls, snapshot.players, snapshot.tableOpen, settings.mode]
  );

  const controlsLocked =
    screen !== 'PLAYING' ||
    ballsMovingUi ||
    Boolean(snapshot.gameOver) ||
    Boolean(renderError) ||
    snapshot.players[snapshot.currentPlayer].isAi ||
    (onlineRoomIdRef.current !== null && snapshot.currentPlayer !== onlineSeatRef.current);

  const spinDotLeft = 50 + spin.x * 36;
  const spinDotTop = 50 - spin.y * 36;
  const activeSpeedMode = snapshot.speedOverride ?? settings.ballSpeed;
  const effectiveDisplayedPowerPct = Math.round(powerUi * settings.cuePowerPercent);

  const cycleInMatchSpeed = () => {
    const idx = SPEED_CYCLE.indexOf(activeSpeedMode);
    const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
    updateSettings({ ballSpeed: next });
    setSnapshot((prev) => ({ ...prev, speedOverride: undefined }));
    showToast(`Ball Speed: ${BALL_SPEED_CONFIGS[next].label}`);
  };

  const toggleTableFelt = () => {
    const order: TableThemeId[] = [
      'royal_purple',
      'tour_blue',
      'emerald',
      'crimson_filigree',
      'arctic_maple',
      'obsidian',
    ];
    const idx = order.indexOf(settings.tableTheme);
    const next = order[(idx + 1) % order.length];
    updateSettings({ tableTheme: next });
    showToast(`Table: ${TABLE_THEMES[next].label}`);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#06120C] text-white select-none touch-none">
      {/* LOGIN SCREEN (3 Options: Facebook, Google, Guest) */}
      {screen === 'LOGIN' && (
        <LoginScreen
          stats={stats}
          settings={settings}
          canGoBack={hasEnteredAsGuestLocally() || Boolean(auth.currentUser)}
          onBack={() => setScreen('HOME_LOBBY')}
          onAuthenticated={({ mergedStats, displayName, notice }) => {
            if (mergedStats) {
              commitStats((prev) => mergePlayerStatsSafely(prev, mergedStats));
            }
            if (
              displayName &&
              (!settingsRef.current.player1Name ||
                settingsRef.current.player1Name === 'Alfaj' ||
                settingsRef.current.player1Name === 'Player')
            ) {
              updateSettings({ player1Name: displayName.slice(0, 14) });
            }
            if (notice) showToast(notice);
            setScreen('HOME_LOBBY');
          }}
        />
      )}

      {/* HOME LOBBY SCREEN (Screenshot 1) */}
      {screen === 'HOME_LOBBY' && (
        <HomeLobbyScreen
          stats={stats}
          settings={settings}
          claimableMissions={claimableMissions}
          dailyReady={dailyReady}
          onOpenMatchLobby={() => setScreen('MATCH_LOBBY')}
          onOpenProfile={() => setScreen('PROFILE')}
          onOpenModal={(m) => {
            setCueModalFocusId(null);
            setActiveModal(m);
          }}
          onOpenSettings={() => setSettingsOpenFromLobby(true)}
          onOpenChest={handleOpenChest}
          onOpenCueById={(id) => {
            setCueModalFocusId(id);
            setActiveModal('cues');
          }}
        />
      )}

      {/* 1v1 CITY TOUR CAROUSEL (Screenshot 3) */}
      {screen === 'MATCH_LOBBY' && (
        <MatchLobbyCarousel
          stats={stats}
          settings={settings}
          claimableMissions={claimableMissions}
          isStartingMatch={isStartingMatch}
          onBack={() => setScreen('HOME_LOBBY')}
          onOpenProfile={() => setScreen('PROFILE')}
          onOpenModal={(m) => {
            setCueModalFocusId(null);
            setActiveModal(m);
          }}
          onOpenSettings={() => setSettingsOpenFromLobby(true)}
          onUpdateSettings={updateSettings}
          onSelectArena={handleSelectArena}
          onFindOnlineArena={handleFindOnlineArena}
          onClaimRing={handleClaimRing}
          onSetEntryFee={(tourId, fee) => {
            commitStats((prev) => ({
              ...prev,
              customEntryFeeByTour: { ...prev.customEntryFeeByTour, [tourId]: fee },
            }));
            showToast(`Stake updated to ${formatChips(fee)} coins`);
          }}
        />
      )}

      {/* PROFILE & TROPHY ROAD (Screenshot 2) */}
      {screen === 'PROFILE' && (
        <ProfileTrophyScreen
          stats={stats}
          settings={settings}
          onBack={() => setScreen('HOME_LOBBY')}
          onOpenSettings={() => setSettingsOpenFromLobby(true)}
          onOpenCues={() => {
            setCueModalFocusId(null);
            setActiveModal('cues');
          }}
          onUpdateName={(name) => updateSettings({ player1Name: name })}
          onSelectAvatar={(avatarId) => {
            commitStats((prev) => ({ ...prev, avatarId }));
            showToast('Avatar updated!');
          }}
          onSelectBanner={(bannerId) => {
            commitStats((prev) => ({ ...prev, bannerId }));
            showToast('Profile banner equipped!');
          }}
          onSelectFrame={(frameId) => {
            commitStats((prev) => ({ ...prev, frameId }));
            showToast('Profile frame equipped!');
          }}
          onClaimMilestone={handleClaimMilestone}
          onImportProgress={(importedStats, importedSettings) => {
            const merged = mergePlayerStatsSafely(statsRef.current, importedStats);
            statsRef.current = merged;
            setStats(merged);
            savePoolStats(merged);
            if (importedSettings) updateSettings(importedSettings);
            showToast('Progress restored safely from backup!');
          }}
          onRestoreMergedStats={handleRestoreMergedStats}
          onEquipRing={(ringId) => {
            commitStats((prev) => ({ ...prev, equippedRingId: ringId }));
            showToast(ringId ? 'Table Ring equipped!' : 'Table Ring hidden');
          }}
          onClaimRing={handleClaimRing}
          onOpenLoginScreen={() => setScreen('LOGIN')}
        />
      )}

      {/* LIVE 3D-SHADED 8 BALL POOL GAMEPLAY — Edge-to-Edge 16:9 Landscape Fullscreen */}
      {inTableView && (
        <div className="fixed inset-0 flex flex-col bg-[#141B29] overflow-hidden">
          <header className="h-9 sm:h-10 shrink-0 pl-safe pr-safe flex items-center justify-between gap-1.5 bg-gradient-to-b from-[#2b374d] via-[#1c2536] to-[#111827] border-b border-white/10 z-20 shadow-md">
            {/* Left: Menu Square + Quick Speed Toggle */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  poolAudio.unlock();
                  setShowSpinPopover(false);
                  if (screen === 'PLAYING') setScreen('PAUSED');
                  else if (screen === 'PAUSED') setScreen('PLAYING');
                }}
                aria-label="Open menu and settings"
                className="w-8 h-8 rounded-lg bg-gradient-to-b from-lime-400 to-emerald-600 text-[#042411] flex items-center justify-center border border-lime-200/70 shadow active:scale-95 transition"
              >
                <Menu className="w-4 h-4 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={cycleInMatchSpeed}
                title="Cycle Ball Speed (Slow / Normal / Fast)"
                className="hidden sm:flex items-center gap-1 px-1.5 h-7 rounded-md bg-black/35 hover:bg-black/55 border border-white/15 text-[9px] font-black text-amber-200 active:scale-95 transition"
              >
                <Gauge className="w-3 h-3" />
                {BALL_SPEED_CONFIGS[activeSpeedMode].label}
              </button>
              <button
                type="button"
                onClick={toggleTableFelt}
                title="Switch Table Felt Theme"
                aria-label="Switch table felt color"
                className="flex items-center justify-center gap-1 px-1.5 h-7 rounded-md bg-black/35 hover:bg-black/55 border border-white/15 text-[9px] font-black text-white/90 active:scale-95 transition"
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/60 shadow-inner shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${
                      (TABLE_THEMES[settings.tableTheme] ?? TABLE_THEMES.royal_purple).feltCenter
                    } 0%, ${
                      (TABLE_THEMES[settings.tableTheme] ?? TABLE_THEMES.royal_purple).feltEdge
                    } 100%)`,
                  }}
                />
                <span className="hidden md:inline">
                  {(TABLE_THEMES[settings.tableTheme] ?? TABLE_THEMES.royal_purple).label.split(' ')[1] ||
                    (TABLE_THEMES[settings.tableTheme] ?? TABLE_THEMES.royal_purple).label}
                </span>
              </button>
            </div>

            {/* Center Scoreboard — full responsive width across 16:9 & ultra-wide landscape */}
            <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 sm:gap-3">
              {/* Player 1 */}
              <div className="flex-1 min-w-0 flex items-center justify-end gap-1.5">
                <div className="min-w-0 flex flex-col items-end">
                  <div className="flex items-center gap-1">
                    <span className="px-1 rounded bg-amber-400 text-[#1e1202] text-[8px] font-black leading-tight">
                      ★{stats.level}
                    </span>
                    <span className="text-[10px] sm:text-xs font-extrabold truncate max-w-[82px] sm:max-w-[140px]">
                      {snapshot.players[0].name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {p1Slots.map((id, idx) => (
                      <MiniBallSlot key={idx} ballId={id} />
                    ))}
                  </div>
                </div>
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0 flex items-center justify-center font-['Outfit'] font-black text-xs border-2 transition ${
                    snapshot.currentPlayer === 0 && !snapshot.gameOver
                      ? 'border-lime-400 shadow-[0_0_12px_rgba(132,204,22,0.85)]'
                      : 'border-white/20 opacity-80'
                  }`}
                  style={{ backgroundColor: snapshot.players[0].avatarColor }}
                >
                  {snapshot.players[0].initials}
                </div>
              </div>

              {/* Center Golden Prize / Match Timer Emblem */}
              <div className="shrink-0 flex flex-col items-center justify-center px-2 sm:px-2.5 py-0.5 rounded-lg bg-gradient-to-b from-amber-400/30 to-amber-900/30 border border-amber-300/45 min-w-[66px]">
                <span className="font-mono text-[11px] font-black text-amber-300 leading-none">
                  {settings.mode === 'practice'
                    ? `${snapshot.pocketedCount[0]}/15`
                    : snapshot.prizeCoins > 0
                    ? formatChips(snapshot.prizeCoins)
                    : `${snapshot.pocketedCount[0]}–${snapshot.pocketedCount[1]}`}
                </span>
                <span className="font-mono text-[7.5px] font-bold tracking-wider text-emerald-200 leading-none mt-0.5">
                  {`${String(Math.floor(matchElapsedSec / 60)).padStart(2, '0')}:${String(matchElapsedSec % 60).padStart(2, '0')}`}
                </span>
              </div>

              {/* Player 2 / AI */}
              <div className="flex-1 min-w-0 flex items-center justify-start gap-1.5">
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0 flex items-center justify-center font-['Outfit'] font-black text-xs border-2 transition ${
                    snapshot.currentPlayer === 1 && !snapshot.gameOver
                      ? 'border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.85)]'
                      : 'border-white/20 opacity-80'
                  }`}
                  style={{ backgroundColor: snapshot.players[1].avatarColor }}
                >
                  {snapshot.players[1].initials}
                </div>
                <div className="min-w-0 flex flex-col items-start">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] sm:text-xs font-extrabold truncate max-w-[82px] sm:max-w-[140px]">
                      {snapshot.players[1].name}
                    </span>
                    <span className="px-1 rounded bg-white/15 text-amber-200 text-[8px] font-black leading-tight">
                      {snapshot.players[1].isAi ? settings.aiDifficulty[0].toUpperCase() : 'P2'}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {p2Slots.map((id, idx) => (
                      <MiniBallSlot key={idx} ballId={id} />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Sound + Glossy Cue Spin Icon */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                aria-label="Toggle sound"
                className="hidden sm:flex w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 items-center justify-center text-white/80 active:scale-95 transition"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (controlsLocked) return;
                  poolAudio.unlock();
                  setShowSpinPopover((v) => !v);
                }}
                aria-label="Cue ball spin English"
                className={`relative w-8 h-8 rounded-full shrink-0 border-2 shadow-lg transition active:scale-95 ${
                  showSpinPopover
                    ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                    : 'border-white/45'
                } ${controlsLocked ? 'opacity-55' : ''}`}
                style={{
                  background:
                    'radial-gradient(circle at 33% 30%, #ffffff 0%, #efeee7 55%, #b8b6ad 100%)',
                }}
              >
                <span
                  className="absolute w-2.5 h-2.5 rounded-full -translate-x-1/2 -translate-y-1/2 border border-white shadow-sm"
                  style={{
                    left: `${spinDotLeft}%`,
                    top: `${spinDotTop}%`,
                    backgroundColor: '#dc2626',
                  }}
                />
              </button>
            </div>
          </header>

          {/* FULL-WIDTH MASSIVE POOL TABLE ARENA */}
          <main className="flex-1 min-h-0 flex items-stretch relative overflow-hidden">
            {screen === 'PLAYING' && snapshot.bannerMessage && (
              <div
                className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 z-10 px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wide shadow backdrop-blur-sm border max-w-[78%] truncate"
                style={{
                  backgroundColor:
                    snapshot.bannerTone === 'foul'
                      ? 'rgba(127, 29, 29, 0.85)'
                      : snapshot.bannerTone === 'good'
                      ? 'rgba(6, 78, 59, 0.85)'
                      : 'rgba(15, 23, 42, 0.68)',
                  borderColor:
                    snapshot.bannerTone === 'foul'
                      ? 'rgba(248, 113, 113, 0.45)'
                      : snapshot.bannerTone === 'good'
                      ? 'rgba(52, 211, 153, 0.45)'
                      : 'rgba(255, 255, 255, 0.14)',
                  color:
                    snapshot.bannerTone === 'foul'
                      ? '#fecaca'
                      : snapshot.bannerTone === 'good'
                      ? '#a7f3d0'
                      : '#e2e8f0',
                }}
              >
                {snapshot.bannerMessage}
              </div>
            )}

            {/* Slim Left Pull-Back Cue Stick Power Meter */}
            <aside className="w-8 sm:w-9 pl-safe shrink-0 flex flex-col items-center justify-center py-1.5 px-0.5 bg-gradient-to-r from-[#0e1522] to-transparent z-10">
              <div
                ref={powerBarRef}
                onPointerDown={handlePowerPointerDown}
                onPointerMove={handlePowerPointerMove}
                onPointerUp={handlePowerPointerUp}
                onPointerCancel={handlePowerPointerCancel}
                className={`relative w-7 sm:w-8 h-full max-h-[300px] rounded-xl border-2 border-[#b6894b]/80 bg-[#120b07]/90 shadow-[inset_0_4px_10px_rgba(0,0,0,0.85),0_4px_12px_rgba(0,0,0,0.5)] overflow-hidden flex justify-center touch-none cursor-ns-resize transition-opacity ${
                  controlsLocked ? 'opacity-40 pointer-events-none' : 'opacity-100'
                }`}
              >
                <div
                  className="absolute left-0 right-0 top-0 transition-all duration-75"
                  style={{
                    height: `${Math.round(powerUi * 100)}%`,
                    background:
                      powerUi > 0.72
                        ? 'linear-gradient(to bottom, #22c55e, #f59e0b, #ef4444)'
                        : powerUi > 0.35
                        ? 'linear-gradient(to bottom, #22c55e, #f59e0b)'
                        : 'linear-gradient(to bottom, #10b981, #22c55e)',
                    opacity: 0.5,
                  }}
                />
                <div className="absolute inset-x-1 top-0 bottom-0 flex flex-col justify-between py-2 pointer-events-none opacity-35">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="w-full h-px bg-amber-100/60" />
                  ))}
                </div>
                <div
                  className="absolute left-1/2 -translate-x-1/2 w-2 h-[76%] flex flex-col items-center pointer-events-none"
                  style={{ top: `${6 + powerUi * 64}%` }}
                >
                  <div className="w-1.5 h-1.5 bg-sky-400 rounded-t-sm" />
                  <div className="w-1.5 h-2 bg-amber-50" />
                  <div className="w-1.5 flex-1 bg-gradient-to-r from-[#d4a562] via-[#f6e0b5] to-[#9b6c30] rounded-b-sm shadow-md" />
                  <div className="w-2 h-2 bg-emerald-400" />
                  <div className="w-2 h-11 bg-gradient-to-r from-[#3e1e0d] via-[#6e3a1e] to-[#231006] rounded-b-md" />
                </div>
                {isChargingPower && powerUi > 0.04 && (
                  <div className="absolute bottom-1 inset-x-0 text-center text-[8px] font-mono font-black text-white drop-shadow">
                    {effectiveDisplayedPowerPct}%
                  </div>
                )}
              </div>
              {isChargingPower && powerUi >= 0.04 ? (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    cancelPowerCharge();
                  }}
                  title="Cancel shot"
                  aria-label="Cancel shot"
                  className="mt-1 px-1 py-0.5 rounded bg-rose-600/90 border border-rose-300/70 text-[7px] font-black text-white flex items-center gap-0.5 shadow active:scale-90 transition"
                >
                  <X className="w-2.5 h-2.5 stroke-[3]" />
                  Stop
                </button>
              ) : (
                <span className="mt-1 text-[7px] font-bold uppercase tracking-tight text-amber-200/80">
                  Pull
                </span>
              )}
            </aside>

            {/* Full-Viewport Edge-to-Edge Live Pool Table Canvas */}
            <div ref={canvasWrapRef} className="flex-1 min-w-0 relative overflow-hidden">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="block w-full h-full touch-none cursor-crosshair"
              />
              {onlineStatusNote && !renderError && (
                <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-amber-950/95 border border-amber-400/60 text-[10px] font-black text-amber-200 shadow-lg">
                  {onlineStatusNote}
                </div>
              )}
              {renderError && (
                <div className="absolute inset-0 z-30 bg-[#07111e]/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
                  <AlertTriangle className="w-9 h-9 text-amber-300 mb-2" />
                  <h3 className="text-sm font-black text-white">Table Display Interrupted</h3>
                  <p className="text-[11px] text-white/70 max-w-[300px] mt-1 mb-3">
                    {renderError} Your Permanent Player ID and coins are safe.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRenderError(null);
                        renderFallbackTriedRef.current = false;
                        updateSettings({ graphicsQuality: 'fallback' });
                        setScreen('HOME_LOBBY');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
                    >
                      Back to Lobby
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenderError(null);
                        updateSettings({ graphicsQuality: 'fallback' });
                        handleRematch();
                      }}
                      className="flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-400 text-[#03140b] text-xs font-black"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry Match
                    </button>
                  </div>
                </div>
              )}
              {screen === 'PLAYING' && !controlsLocked && (
                <>
                  <button
                    type="button"
                    onPointerDown={startFineAim(-1)}
                    onPointerUp={stopFineAim}
                    onPointerCancel={stopFineAim}
                    onPointerLeave={stopFineAim}
                    onContextMenu={(e) => e.preventDefault()}
                    aria-label="Fine aim left"
                    title="Hold to fine-aim counter-clockwise"
                    className="absolute bottom-1.5 left-1.5 w-8 h-8 rounded-full bg-slate-950/60 hover:bg-slate-900/80 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white/90 shadow-lg active:scale-90 active:border-amber-300/70 transition touch-none z-10"
                  >
                    <Minus className="w-4 h-4 stroke-[2.5]" />
                  </button>
                  <div
                    onPointerDown={handleAimWheelDown}
                    onPointerMove={handleAimWheelMove}
                    onPointerUp={handleAimWheelUp}
                    onPointerCancel={handleAimWheelUp}
                    aria-label="Aim Wheel Control"
                    title="Slide up/down for precision 360° aiming"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-28 sm:h-36 rounded-full bg-slate-950/65 hover:bg-slate-900/80 border border-sky-300/45 shadow-[0_0_12px_rgba(56,189,248,0.28)] flex flex-col items-center justify-between py-1.5 touch-none cursor-ns-resize z-10 backdrop-blur-sm"
                  >
                    {Array.from({ length: 7 }).map((_, i) => (
                      <span
                        key={i}
                        className={`rounded-full ${
                          i === 3 ? 'w-3 h-1 bg-amber-300' : 'w-2 h-0.5 bg-sky-200/70'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onPointerDown={startFineAim(1)}
                    onPointerUp={stopFineAim}
                    onPointerCancel={stopFineAim}
                    onPointerLeave={stopFineAim}
                    onContextMenu={(e) => e.preventDefault()}
                    aria-label="Fine aim right"
                    title="Hold to fine-aim clockwise"
                    className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-slate-950/60 hover:bg-slate-900/80 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white/90 shadow-lg active:scale-90 active:border-amber-300/70 transition touch-none z-10"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </>
              )}
            </div>

            {/* Slim Right Column: Quick Cues Switcher + Chrome Ball Return Tray */}
            <aside className="w-8 sm:w-9 pr-safe shrink-0 flex flex-col items-center justify-between py-1.5 px-0.5 bg-gradient-to-l from-[#0e1522] to-transparent z-10 gap-1">
              <button
                type="button"
                onClick={() => {
                  setCueModalFocusId(null);
                  setActiveModal('cues');
                }}
                title="Switch Cue"
                className="w-7 h-7 rounded-lg bg-gradient-to-b from-sky-500 to-blue-800 border border-sky-200/60 flex items-center justify-center text-xs shadow active:scale-95 transition shrink-0"
              >
                🥢
              </button>

              <div className="relative w-7 sm:w-8 flex-1 max-h-[255px] rounded-xl border-x-2 border-t-2 border-slate-400/55 bg-gradient-to-r from-zinc-900 via-zinc-800/90 to-zinc-950 shadow-[inset_0_0_10px_rgba(0,0,0,0.9),0_4px_10px_rgba(0,0,0,0.5)] flex flex-col-reverse items-center gap-0.5 py-1 overflow-hidden">
                <div className="absolute inset-y-2 left-1/2 -translate-x-1/2 w-[2px] bg-white/10 rounded-full pointer-events-none" />
                {pocketedTrayBalls.slice(-9).map((b) => (
                  <TrayBall key={b.id} ball={b} />
                ))}
              </div>
              <span className="text-[7px] font-mono font-bold text-slate-300/70">
                {pocketedTrayBalls.length}/15
              </span>
            </aside>
          </main>
        </div>
      )}

      {/* Spin Popover */}
      {showSpinPopover && (
        <SpinControlPopover
          spin={spin}
          onChange={(nextSpin) => {
            spinRef.current = nextSpin;
            setSpin(nextSpin);
          }}
          onClose={() => setShowSpinPopover(false)}
        />
      )}

      {/* Pause / Settings Modal (also accessible from Lobby gear button!) */}
      {(screen === 'PAUSED' || settingsOpenFromLobby) && (
        <PauseSettingsModal
          settings={settings}
          isInMatch={screen === 'PAUSED'}
          onUpdateSettings={updateSettings}
          onResume={() => {
            setSettingsOpenFromLobby(false);
            if (screen === 'PAUSED') setScreen('PLAYING');
          }}
          onRestart={handleRematch}
          onMainMenu={() => {
            if (snapshotRef.current.shotsTaken === 0 && activeEscrowRef.current && !activeEscrowRef.current.committed) {
              refundActiveEscrow('Match exited before break — entry fee refunded.');
            }
            disconnectOnlineRoom();
            resetAiState();
            setShowSpinPopover(false);
            setSettingsOpenFromLobby(false);
            setRenderError(null);
            setScreen('HOME_LOBBY');
          }}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'GAME_OVER' && snapshot.gameOver && (
        <GameOverModal
          summary={snapshot.gameOver}
          stats={stats}
          onPlayAgain={handleRematch}
          onClaimRing={handleClaimRing}
          onMainMenu={() => {
            disconnectOnlineRoom();
            resetAiState();
            setShowSpinPopover(false);
            setRenderError(null);
            setScreen('HOME_LOBBY');
          }}
        />
      )}

      {/* Lobby Feature Modals */}
      {activeModal === 'cues' && (
        <CueCollectionModal
          stats={stats}
          initialCueId={cueModalFocusId}
          onClose={() => setActiveModal('none')}
          onEquipCue={(cueId) => {
            commitStats((prev) => ({ ...prev, equippedCueId: cueId }));
            showToast(`Equipped ${getCueById(cueId).name}!`);
          }}
          onBuyCue={handleBuyCue}
          onUpgradeCue={handleUpgradeCue}
        />
      )}

      {activeModal === 'shop' && (
        <ShopModal
          stats={stats}
          settings={settings}
          onClose={() => setActiveModal('none')}
          onClaimFreeCoins={() => {
            commitStats((prev) => ({ ...prev, coins: prev.coins + 2500 }));
            poolAudio.playPocketDrop();
            showToast('+2,500 Coins added!');
          }}
          onExchangeCashForCoins={(cashCost, coinGain) => {
            if (stats.cash < cashCost) return;
            commitStats((prev) => ({
              ...prev,
              cash: prev.cash - cashCost,
              coins: prev.coins + coinGain,
            }));
            poolAudio.playWinFanfare();
            showToast(`Purchased +${formatChips(coinGain)} Coins!`);
          }}
          onOpenSurpriseChest={handleOpenSurpriseChest}
          onSelectTheme={(theme: TableThemeId) => {
            updateSettings({ tableTheme: theme });
            showToast(`Applied ${theme.replace('_', ' ')} table felt!`);
          }}
        />
      )}

      {(activeModal === 'missions' ||
        activeModal === 'rewards' ||
        activeModal === 'seasons' ||
        activeModal === 'leaderboard') && (
        <MissionsRewardsModal
          tab={activeModal as HubTab}
          stats={stats}
          settings={settings}
          dailyReady={dailyReady}
          onChangeTab={(t) => setActiveModal(t)}
          onClose={() => setActiveModal('none')}
          onClaimMission={handleClaimMission}
          onClaimDaily={handleClaimDaily}
          onClaimSeasonTier={handleClaimSeasonTier}
          onUnlockPremiumPass={handleUnlockPremiumPass}
        />
      )}

      {activeModal === 'tables' && (
        <TableCollectionModal
          stats={stats}
          settings={settings}
          onClose={() => setActiveModal('none')}
          onSelectTheme={(theme: TableThemeId) => {
            updateSettings({ tableTheme: theme });
            showToast(`Applied ${theme.replace('_', ' ')} cloth!`);
          }}
          onSelectSticker={(stickerId: string) => {
            commitStats((prev) => ({ ...prev, selectedStickerId: stickerId }));
            showToast('Table sticker updated!');
          }}
          onBuySticker={(st: TableStickerDef) => {
            if (stats.coins < st.priceCoins) return;
            commitStats((prev) => ({
              ...prev,
              coins: prev.coins - st.priceCoins,
              unlockedStickerIds: Array.from(new Set([...prev.unlockedStickerIds, st.id])),
              selectedStickerId: st.id,
            }));
            poolAudio.playWinFanfare();
            showToast(`Unlocked & Applied ${st.name}!`);
          }}
          onEquipRing={(ringId) => {
            commitStats((prev) => ({ ...prev, equippedRingId: ringId }));
            showToast(ringId ? 'Table Ring equipped!' : 'Table Ring hidden');
          }}
          onClaimRing={handleClaimRing}
          onPlayArena={handleSelectArena}
        />
      )}

      {activeModal === 'clubs' && (
        <ClubsModal
          stats={stats}
          playerName={settings.player1Name || 'Player'}
          onClose={() => setActiveModal('none')}
          onSaveClub={(club) => {
            commitStats((prev) => ({ ...prev, club }));
            showToast(club ? `Club "${club.name}" saved!` : 'Left club');
          }}
        />
      )}

      {activeModal === 'inbox' && (
        <InboxModal
          stats={stats}
          onClose={() => setActiveModal('none')}
          onClaimMessage={(msg: InboxMessageDef) => {
            if ((stats.claimedInboxIds || []).includes(msg.id)) return;
            commitStats((prev) => ({
              ...prev,
              coins: prev.coins + msg.rewardCoins,
              cash: prev.cash + msg.rewardCash,
              claimedInboxIds: Array.from(new Set([...(prev.claimedInboxIds || []), msg.id])),
            }));
            poolAudio.playWinFanfare();
            showToast(`Claimed +${formatChips(msg.rewardCoins)} Coins & +${msg.rewardCash} Cash!`);
          }}
        />
      )}

      {matchStartState && (
        <MatchStartModal
          arena={matchStartState.arena}
          phase={matchStartState.phase}
          statusText={matchStartState.statusText}
          elapsedSec={matchStartState.elapsedSec}
          maxWaitSec={12}
          stats={stats}
          playerName={settings.player1Name || 'Player'}
          opponentLabel={matchStartState.opponentLabel}
          opponentBadge={matchStartState.opponentBadge}
          isOnlineAttempt={matchStartState.isOnline}
          onConfirmPlay={() => handleConfirmStartMatch(matchStartState.arena)}
          onFindOnline={() => {
            const target = matchStartState.arena;
            clearMatchTimers();
            disconnectOnlineRoom();
            setMatchStartState(null);
            window.setTimeout(() => {
              handleFindOnlineArena(target);
            }, 30);
          }}
          onOpenShop={() => {
            clearMatchTimers();
            disconnectOnlineRoom();
            setMatchStartState(null);
            setActiveModal('shop');
          }}
          onStartPractice={() => {
            clearMatchTimers();
            disconnectOnlineRoom();
            setMatchStartState(null);
            startMatch({ mode: 'practice', tour: null });
          }}
          onRetry={() => {
            const target = matchStartState.arena;
            const wasOnline = matchStartState.isOnline;
            clearMatchTimers();
            disconnectOnlineRoom();
            setMatchStartState(null);
            window.setTimeout(() => {
              if (wasOnline) handleFindOnlineArena(target);
              else handleSelectArena(target);
            }, 30);
          }}
          onPlayAiNow={() => {
            const target = matchStartState.arena;
            clearMatchTimers();
            disconnectOnlineRoom();
            setMatchStartState(null);
            window.setTimeout(() => {
              startMatch({ mode: 'vs_ai', tour: target });
            }, 30);
          }}
          onCancel={handleCancelMatchStart}
        />
      )}

      {(activeModal === 'events' || activeModal === 'minigames') && (
        <SpecialMinigamesModal
          mode={activeModal}
          stats={stats}
          onClose={() => setActiveModal('none')}
          onLaunchQuickMatch={(mode, speedOverride) =>
            startMatch({ mode, tour: null, speedOverride })
          }
          onSpinWheelReward={(coins, cash, xp) => {
            commitStats((prev) =>
              addXpAndLevelUp(
                {
                  ...prev,
                  coins: prev.coins + coins,
                  cash: prev.cash + cash,
                  lastSpinDate: todayStr,
                },
                xp
              )
            );
            poolAudio.playWinFanfare();
            showToast(`Lucky Spin: +${formatChips(coins)} Coins${cash ? ` +${cash} Cash` : ''}!`);
          }}
        />
      )}

      {/* Non-blocking Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-emerald-950/95 border border-emerald-400/60 text-xs font-extrabold text-emerald-100 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Mobile Browser Portrait Guard (Android APK locks landscape natively in MainActivity) */}
      {isPortraitMobile && (
        <div className="fixed inset-0 z-[100] bg-[#06120C]/98 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-sky-500/20 border border-emerald-400/50 flex items-center justify-center">
            <RotateCw className="w-8 h-8 text-emerald-300 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
          <div>
            <h2 className="font-['Outfit'] text-xl font-black text-white">
              Rotate to Landscape (16:9)
            </h2>
            <p className="text-xs text-white/65 mt-1 max-w-[260px]">
              8 Ball King is designed for full-screen horizontal landscape gameplay.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const el = document.documentElement;
              if (el.requestFullscreen) {
                el.requestFullscreen().catch(() => {});
              }
              try {
                const ori = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
                ori?.lock?.('landscape')?.catch(() => {});
              } catch {
                // Ignore unsupported browsers
              }
            }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-green-300 text-[#04140d] font-black text-sm shadow-lg active:scale-95 transition"
          >
            Enter Fullscreen Landscape
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
