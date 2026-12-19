import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Volume2, VolumeX } from 'lucide-react';
import {
  AppScreen,
  BallGroup,
  BallState,
  GameMode,
  GameSettings,
  MatchSnapshot,
  PlayerStats,
  ShotRecord,
  SpinOffset,
} from './types/pool';
import {
  BALL_R,
  BALL_STYLES,
  HEAD_STRING_X,
  RAIL_THICKNESS,
  TABLE_H,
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
import { poolAudio } from './game/poolAudio';
import {
  loadPoolSettings,
  loadPoolStats,
  savePoolSettings,
  savePoolStats,
} from './services/poolStorage';
import { LocalOfflineTransport } from './services/multiplayerAdapter';
import { SpinControlPopover } from './components/pool/SpinControlPopover';
import { TitleMenuModal } from './components/pool/TitleMenuModal';
import { PauseSettingsModal } from './components/pool/PauseSettingsModal';
import { GameOverModal } from './components/pool/GameOverModal';

function makeInitials(name: string, fallback: string): string {
  const clean = name.trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function createFreshMatch(settings: GameSettings): MatchSnapshot {
  const isAiMode = settings.mode === 'vs_ai' || settings.mode === 'offline';
  const isPractice = settings.mode === 'practice';
  const p1Name = settings.player1Name.trim() || 'Player 1';
  const p2Name = isPractice
    ? 'Practice'
    : isAiMode
    ? `ALFAJ AI (${settings.aiDifficulty.toUpperCase()})`
    : settings.player2Name.trim() || 'Player 2';

  return {
    balls: createInitialRack(),
    currentPlayer: 0,
    players: [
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
    ],
    tableOpen: true,
    isBreakShot: true,
    ballInHand: true,
    ballInHandBehindLine: true,
    turnCount: 0,
    shotsTaken: 0,
    foulsCommitted: 0,
    pocketedCount: [0, 0],
    bannerMessage: isPractice
      ? 'Practice Mode · Drag felt to aim, pull left bar to shoot'
      : 'Break Shot · Place cue ball or pull left bar to break',
    bannerTone: 'info',
    gameOver: null,
  };
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

interface MiniBallSlotProps {
  ballId: number | null;
}

const MiniBallSlot: React.FC<MiniBallSlotProps> = ({ ballId }) => {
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

interface TrayBallProps {
  ball: BallState;
}

const TrayBall: React.FC<TrayBallProps> = ({ ball }) => {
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
  for (let i = 0; i < 7; i++) {
    slots.push(i < rem.length ? rem[i] : null);
  }
  return slots;
}

export function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadPoolSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadPoolStats());
  const [screen, setScreen] = useState<AppScreen>('TITLE_MENU');
  const [snapshot, setSnapshot] = useState<MatchSnapshot>(() => createFreshMatch(loadPoolSettings()));
  const [spin, setSpin] = useState<SpinOffset>({ x: 0, y: 0 });
  const [showSpinPopover, setShowSpinPopover] = useState(false);
  const [powerUi, setPowerUi] = useState(0);
  const [isChargingPower, setIsChargingPower] = useState(false);
  const [ballsMovingUi, setBallsMovingUi] = useState(false);

  // Refs for zero-lag 60 FPS simulation & rendering
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<PoolTableRenderer | null>(null);
  const transportRef = useRef<LocalOfflineTransport>(new LocalOfflineTransport());

  const screenRef = useRef<AppScreen>(screen);
  const settingsRef = useRef<GameSettings>(settings);
  const snapshotRef = useRef<MatchSnapshot>(snapshot);
  const spinRef = useRef<SpinOffset>(spin);
  const statsRef = useRef<PlayerStats>(stats);

  const aimAngleRef = useRef<number>(0);
  const powerRef = useRef<number>(0);
  const activeSpinRef = useRef<SpinOffset>({ x: 0, y: 0 });
  const shotInProgressRef = useRef<boolean>(false);
  const shotRecordRef = useRef<ShotRecord | null>(null);
  const pocketOrderRef = useRef<number>(1);
  const ballInHandValidRef = useRef<boolean>(true);
  const renderTransformRef = useRef({ offsetX: 0, offsetY: 0, scale: 1 });

  // Pointer interaction refs
  const draggingCueBallRef = useRef<boolean>(false);
  const draggingAimRef = useRef<boolean>(false);
  const powerBarStartYRef = useRef<number>(0);
  const powerBarDraggingRef = useRef<boolean>(false);
  const powerBarRef = useRef<HTMLDivElement>(null);

  // Keyboard charge ref
  const spaceChargingRef = useRef<boolean>(false);
  const spaceChargeDirRef = useRef<number>(1);

  // AI turn state machine ref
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

  // Sync refs with React state
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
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
      // Live update player names inside ongoing match
      if (patch.player1Name !== undefined || patch.player2Name !== undefined) {
        setSnapshot((snap) => {
          const isAiMode = next.mode === 'vs_ai' || next.mode === 'offline';
          const isPractice = next.mode === 'practice';
          const p1 = next.player1Name.trim() || 'Player 1';
          const p2 = isPractice
            ? 'Practice'
            : isAiMode
            ? `ALFAJ AI (${next.aiDifficulty.toUpperCase()})`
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

  const startNewMatch = useCallback(() => {
    poolAudio.unlock();
    const fresh = createFreshMatch(settingsRef.current);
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
    shotRecordRef.current = null;
    pocketOrderRef.current = 1;
    ballInHandValidRef.current = true;
    setBallsMovingUi(false);
    setShowSpinPopover(false);
    resetAiState();
    setScreen('PLAYING');
  }, [resetAiState]);

  const executeShot = useCallback((angle: number, power01: number, shotSpin: SpinOffset) => {
    const snap = snapshotRef.current;
    if (shotInProgressRef.current || snap.gameOver) return;
    if (power01 < 0.05) return;

    poolAudio.unlock();
    const { appliedSpin } = strikeCueBall(snap.balls, angle, power01, shotSpin);
    activeSpinRef.current = { ...appliedSpin };
    shotRecordRef.current = {
      firstContactBallId: null,
      pocketedBallIds: [],
      hitRailAfterContact: false,
      scratched: false,
      shooter: snap.currentPlayer,
    };
    shotInProgressRef.current = true;
    setBallsMovingUi(true);
    setShowSpinPopover(false);

    // Clear ball-in-hand flag the moment cue ball is struck
    if (snap.ballInHand) {
      snap.ballInHand = false;
      snap.ballInHandBehindLine = false;
    }

    poolAudio.playCueStrike(power01);
    transportRef.current.sendShot({
      roomId: 'local-match',
      playerSeat: snap.currentPlayer,
      aimAngle: angle,
      power01,
      spin: shotSpin,
      timestamp: Date.now(),
    });

    // Reset UI spin & power
    powerRef.current = 0;
    setPowerUi(0);
    setIsChargingPower(false);
    setSpin({ x: 0, y: 0 });
    spinRef.current = { x: 0, y: 0 };
  }, []);

  const finishShotAndResolve = useCallback(() => {
    const prev = snapshotRef.current;
    const record = shotRecordRef.current;
    shotInProgressRef.current = false;
    shotRecordRef.current = null;
    setBallsMovingUi(false);

    if (!record) return;

    const resolved = resolveTurnAfterShot(prev, record, settingsRef.current.mode);
    snapshotRef.current = resolved;
    setSnapshot(resolved);

    // Persist pocketed ball count to stats
    const nonCuePocketed = record.pocketedBallIds.filter((id) => id !== 0).length;
    if (record.shooter === 0 && nonCuePocketed > 0) {
      const updatedStats: PlayerStats = {
        ...statsRef.current,
        ballsPocketed: statsRef.current.ballsPocketed + nonCuePocketed,
      };
      statsRef.current = updatedStats;
      setStats(updatedStats);
      savePoolStats(updatedStats);
    }

    if (resolved.bannerTone === 'foul' && !resolved.gameOver) {
      poolAudio.playFoul();
    }

    if (resolved.gameOver) {
      poolAudio.playWinFanfare();
      const s = statsRef.current;
      const isHumanWin = resolved.gameOver.winner === 0;
      const nextStreak =
        settingsRef.current.mode === 'practice'
          ? s.currentStreak
          : isHumanWin
          ? s.currentStreak + 1
          : 0;
      const updatedStats: PlayerStats = {
        ...s,
        matchesPlayed:
          settingsRef.current.mode === 'practice' ? s.matchesPlayed : s.matchesPlayed + 1,
        wins:
          settingsRef.current.mode === 'practice' ? s.wins : s.wins + (isHumanWin ? 1 : 0),
        losses:
          settingsRef.current.mode === 'practice' ? s.losses : s.losses + (isHumanWin ? 0 : 1),
        currentStreak: nextStreak,
        bestStreak: Math.max(s.bestStreak, nextStreak),
      };
      statsRef.current = updatedStats;
      setStats(updatedStats);
      savePoolStats(updatedStats);
      setScreen('GAME_OVER');
      resetAiState();
    }
  }, [resetAiState]);

  // Helper to convert viewport pointer coordinates into logical table surface space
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
    return (
      screenRef.current === 'PLAYING' &&
      !shotInProgressRef.current &&
      !snap.gameOver &&
      !snap.players[snap.currentPlayer].isAi
    );
  }, []);

  // Canvas pointer handlers (aiming + ball-in-hand cue placement)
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
    e.currentTarget.setPointerCapture(e.pointerId);

    // If ball-in-hand and pointer grabs near cue ball, drag cue ball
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

    if (draggingAimRef.current) {
      if (Math.hypot(tx - cue.x, ty - cue.y) > 8) {
        aimAngleRef.current = Math.atan2(ty - cue.y, tx - cue.x);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    draggingCueBallRef.current = false;
    draggingAimRef.current = false;
  };

  // Left vertical pull-back cue stick power meter handlers
  const handlePowerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    poolAudio.unlock();
    if (!isHumanTurn()) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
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
    powerBarDraggingRef.current = false;
    const releasePower = powerRef.current;
    if (releasePower >= 0.06 && isHumanTurn()) {
      executeShot(aimAngleRef.current, releasePower, spinRef.current);
    } else {
      powerRef.current = 0;
      setPowerUi(0);
      setIsChargingPower(false);
    }
  };

  // Keyboard accessibility for desktop playtesting (arrows aim, space shoots, Esc pauses)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSpinPopover) setShowSpinPopover(false);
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
        if (p >= 0.06 && isHumanTurn()) {
          executeShot(aimAngleRef.current, p, spinRef.current);
        } else {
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
  }, [executeShot, isHumanTurn, showSpinPopover]);

  // Main 60 FPS Canvas & Physics RAF Loop
  useEffect(() => {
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

      // Desktop spacebar smooth oscillation charging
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

      // Physics simulation step when playing
      if (curScreen === 'PLAYING' && shotInProgressRef.current) {
        const events = stepPhysics(
          snap.balls,
          dt,
          shotRecordRef.current,
          activeSpinRef.current,
          () => pocketOrderRef.current++
        );
        if (events.ballCollisions > 0) {
          poolAudio.playBallHit(events.maxBallImpactSpeed);
        }
        if (events.railHits > 0) {
          poolAudio.playRailHit(events.maxRailImpactSpeed);
        }
        if (events.pocketedThisStep.length > 0) {
          poolAudio.playPocketDrop();
          // Trigger light UI refresh for chrome ball return tray
          setSnapshot((prev) => ({ ...prev, balls: [...prev.balls] }));
        }

        if (!isAnyBallMoving(snap.balls)) {
          finishShotAndResolve();
        }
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
          const p = ai.plan.power * t;
          powerRef.current = p;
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

      // Render table frame
      resizeCanvas();
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr =
            cfg.graphicsQuality === 'fallback'
              ? 1
              : Math.min(2, window.devicePixelRatio || 1);
          const vw = canvas.width / dpr;
          const vh = canvas.height / dpr;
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

          const transform = renderer.render(ctx, vw, vh, {
            balls: snap.balls,
            themeId: cfg.tableTheme,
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
          });
          renderTransformRef.current = transform;
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [executeShot, finishShotAndResolve, isHumanTurn, resetAiState]);

  // Derived HUD collections
  const pocketedTrayBalls = useMemo(() => {
    return snapshot.balls
      .filter((b) => b.id !== 0 && b.pocketed)
      .sort((a, b) => a.pocketOrder - b.pocketOrder);
  }, [snapshot.balls]);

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
    snapshot.players[snapshot.currentPlayer].isAi;

  const spinDotLeft = 50 + spin.x * 36;
  const spinDotTop = 50 - spin.y * 36;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#06120C] text-white overflow-hidden select-none touch-none">
      {/* Top Miniclip-inspired HUD Bar */}
      <header className="h-12 sm:h-14 shrink-0 px-2 sm:px-3 flex items-center justify-between gap-2 bg-gradient-to-b from-[#0f172a] via-[#0c1420] to-[#081018]/95 border-b border-white/10 z-20">
        {/* Left Menu Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              poolAudio.unlock();
              setShowSpinPopover(false);
              if (screen === 'PLAYING') setScreen('PAUSED');
              else if (screen === 'PAUSED') setScreen('PLAYING');
            }}
            aria-label="Open menu and settings"
            className="w-9 h-9 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-[#03140b] flex items-center justify-center shadow-[0_2px_10px_rgba(16,185,129,0.4)] active:scale-95 transition"
          >
            <Menu className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Center Match Scoreboard: P1 | Badge | P2 */}
        <div className="flex-1 min-w-0 max-w-[780px] flex items-center justify-center gap-1.5 sm:gap-3">
          {/* Player 1 */}
          <div className="flex-1 min-w-0 flex items-center justify-end gap-1.5 sm:gap-2">
            <div className="min-w-0 flex flex-col items-end">
              <div className="flex items-center gap-1.5">
                {snapshot.players[0].group && (
                  <span className="hidden sm:inline text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    {snapshot.players[0].group === 'solid' ? 'Solids' : 'Stripes'}
                  </span>
                )}
                <span className="text-[11px] sm:text-xs font-extrabold truncate max-w-[90px] sm:max-w-[140px]">
                  {snapshot.players[0].name}
                </span>
              </div>
              <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5">
                {p1Slots.map((id, idx) => (
                  <MiniBallSlot key={idx} ballId={id} />
                ))}
              </div>
            </div>
            <div
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl shrink-0 flex items-center justify-center font-['Outfit'] font-extrabold text-xs sm:text-sm border-2 transition ${
                snapshot.currentPlayer === 0 && !snapshot.gameOver
                  ? 'border-emerald-400 shadow-[0_0_12px_rgba(34,197,94,0.75)] scale-105'
                  : 'border-white/15 opacity-75'
              }`}
              style={{ backgroundColor: snapshot.players[0].avatarColor }}
            >
              {snapshot.players[0].initials}
            </div>
          </div>

          {/* Center Emblem Badge */}
          <div className="shrink-0 flex flex-col items-center justify-center px-2 sm:px-3 py-1 rounded-xl bg-gradient-to-b from-amber-500/25 to-amber-900/25 border border-amber-400/35 min-w-[60px]">
            <span className="text-[8px] font-bold uppercase tracking-widest text-amber-300/90 leading-none">
              {settings.mode === 'practice'
                ? 'Practice'
                : snapshot.tableOpen
                ? 'Open'
                : `Turn ${snapshot.turnCount + 1}`}
            </span>
            <span className="font-mono text-xs font-black text-amber-200 leading-tight mt-0.5">
              {settings.mode === 'practice'
                ? `${snapshot.pocketedCount[0]}/15`
                : `${snapshot.pocketedCount[0]}–${snapshot.pocketedCount[1]}`}
            </span>
          </div>

          {/* Player 2 / AI */}
          <div className="flex-1 min-w-0 flex items-center justify-start gap-1.5 sm:gap-2">
            <div
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl shrink-0 flex items-center justify-center font-['Outfit'] font-extrabold text-xs sm:text-sm border-2 transition ${
                snapshot.currentPlayer === 1 && !snapshot.gameOver
                  ? 'border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.75)] scale-105'
                  : 'border-white/15 opacity-75'
              }`}
              style={{ backgroundColor: snapshot.players[1].avatarColor }}
            >
              {snapshot.players[1].initials}
            </div>
            <div className="min-w-0 flex flex-col items-start">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] sm:text-xs font-extrabold truncate max-w-[90px] sm:max-w-[140px]">
                  {snapshot.players[1].name}
                </span>
                {snapshot.players[1].group && (
                  <span className="hidden sm:inline text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30">
                    {snapshot.players[1].group === 'solid' ? 'Solids' : 'Stripes'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5">
                {p2Slots.map((id, idx) => (
                  <MiniBallSlot key={idx} ballId={id} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls: Sound Toggle + Spin/English Cue Ball */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            aria-label="Toggle sound"
            className="hidden sm:flex w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 items-center justify-center text-white/80 active:scale-95 transition"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-300" />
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
            title="Cue Ball Spin (English)"
            className={`relative w-9 h-9 rounded-full shrink-0 border-2 shadow-lg transition active:scale-95 ${
              showSpinPopover
                ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                : 'border-white/35'
            } ${controlsLocked ? 'opacity-50' : ''}`}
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

      {/* Main Play Arena: Left Power Cue Bar | Center Pool Table | Right Chrome Ball Return */}
      <main className="flex-1 min-h-0 flex items-stretch relative overflow-hidden">
        {/* Subtle floating turn / foul banner */}
        {screen === 'PLAYING' && snapshot.bannerMessage && (
          <div className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-10 px-3 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold tracking-wide shadow-md backdrop-blur-sm border max-w-[80%] truncate"
            style={{
              backgroundColor:
                snapshot.bannerTone === 'foul'
                  ? 'rgba(127, 29, 29, 0.85)'
                  : snapshot.bannerTone === 'good'
                  ? 'rgba(6, 78, 59, 0.85)'
                  : 'rgba(15, 23, 42, 0.72)',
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

        {/* Left Pull-Back Cue Stick Power Meter (matches screenshot #3) */}
        <aside className="w-11 sm:w-14 shrink-0 flex flex-col items-center justify-center py-4 px-1 bg-gradient-to-r from-[#040a07] to-transparent z-10">
          <div
            ref={powerBarRef}
            onPointerDown={handlePowerPointerDown}
            onPointerMove={handlePowerPointerMove}
            onPointerUp={handlePowerPointerUp}
            onPointerCancel={handlePowerPointerUp}
            className={`relative w-8 sm:w-10 h-full max-h-[300px] rounded-xl border-2 border-[#b6894b]/75 bg-[#120b07]/90 shadow-[inset_0_4px_12px_rgba(0,0,0,0.8),0_4px_14px_rgba(0,0,0,0.5)] overflow-hidden flex justify-center touch-none cursor-ns-resize transition-opacity ${
              controlsLocked ? 'opacity-40 pointer-events-none' : 'opacity-100'
            }`}
            title="Pull down and release to shoot"
          >
            {/* Calibrated side power gradient bar */}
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
                opacity: 0.42,
              }}
            />

            {/* Measurement notch marks */}
            <div className="absolute inset-x-1 top-0 bottom-0 flex flex-col justify-between py-2 pointer-events-none opacity-35">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="w-full h-px bg-amber-100/60" />
              ))}
            </div>

            {/* Pullable mini cue stick inside meter */}
            <div
              className="absolute left-1/2 -translate-x-1/2 w-2.5 sm:w-3 h-[76%] flex flex-col items-center pointer-events-none"
              style={{
                top: `${6 + powerUi * 64}%`,
              }}
            >
              {/* Blue chalk tip */}
              <div className="w-1.5 h-1.5 bg-sky-400 rounded-t-sm" />
              {/* Ivory ferrule */}
              <div className="w-1.5 h-2 bg-amber-50" />
              {/* Maple shaft */}
              <div className="w-2 flex-1 bg-gradient-to-r from-[#d4a562] via-[#f6e0b5] to-[#9b6c30] rounded-b-sm shadow-md" />
              {/* Emerald accent collar */}
              <div className="w-2.5 h-2 bg-emerald-400" />
              {/* Walnut grip butt */}
              <div className="w-2.5 h-12 bg-gradient-to-r from-[#3e1e0d] via-[#6e3a1e] to-[#231006] rounded-b-md" />
            </div>

            {/* Live power percentage badge when charging */}
            {isChargingPower && powerUi > 0.04 && (
              <div className="absolute bottom-1 inset-x-0 text-center text-[9px] font-mono font-black text-white drop-shadow">
                {Math.round(powerUi * 100)}%
              </div>
            )}
          </div>
          <span className="mt-1.5 text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-amber-200/65">
            {isChargingPower ? 'Release' : 'Pull'}
          </span>
        </aside>

        {/* Center Live 3D-Shaded Pool Table Canvas */}
        <div
          ref={canvasWrapRef}
          className="flex-1 min-w-0 relative overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className="block w-full h-full touch-none cursor-crosshair"
          />
        </div>

        {/* Right Vertical Chrome Ball Return Tray (matches all 3 screenshots!) */}
        <aside className="w-10 sm:w-12 shrink-0 flex flex-col items-center justify-center py-4 px-1 bg-gradient-to-l from-[#040a07] to-transparent z-10">
          <div className="relative w-8 sm:w-9 h-full max-h-[300px] rounded-xl border-x-2 border-t-2 border-slate-400/55 bg-gradient-to-r from-zinc-900 via-zinc-800/90 to-zinc-950 shadow-[inset_0_0_12px_rgba(0,0,0,0.9),0_4px_12px_rgba(0,0,0,0.5)] flex flex-col-reverse items-center gap-1 py-1.5 overflow-hidden">
            {/* Inner metallic guide rod line */}
            <div className="absolute inset-y-2 left-1/2 -translate-x-1/2 w-[3px] bg-white/10 rounded-full pointer-events-none" />
            {pocketedTrayBalls.slice(-10).map((b) => (
              <TrayBall key={b.id} ball={b} />
            ))}
          </div>
          <span className="mt-1.5 text-[8px] sm:text-[9px] font-mono font-bold text-slate-300/60">
            {pocketedTrayBalls.length}/15
          </span>
        </aside>
      </main>

      {/* Modals & Popovers */}
      {showSpinPopover && (
        <SpinControlPopover
          spin={spin}
          onChange={setSpin}
          onClose={() => setShowSpinPopover(false)}
        />
      )}

      {screen === 'TITLE_MENU' && (
        <TitleMenuModal
          settings={settings}
          stats={stats}
          onUpdateSettings={updateSettings}
          onStartMatch={startNewMatch}
        />
      )}

      {screen === 'PAUSED' && (
        <PauseSettingsModal
          settings={settings}
          onUpdateSettings={updateSettings}
          onResume={() => setScreen('PLAYING')}
          onRestart={startNewMatch}
          onMainMenu={() => {
            resetAiState();
            setShowSpinPopover(false);
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {screen === 'GAME_OVER' && snapshot.gameOver && (
        <GameOverModal
          summary={snapshot.gameOver}
          stats={stats}
          onPlayAgain={startNewMatch}
          onMainMenu={() => {
            resetAiState();
            setShowSpinPopover(false);
            setScreen('TITLE_MENU');
          }}
        />
      )}
    </div>
  );
}

export default App;
