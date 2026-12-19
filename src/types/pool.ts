export type AppScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GameMode = 'vs_ai' | 'local_2p' | 'practice' | 'offline';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type TableThemeId = 'emerald' | 'tour_blue' | 'obsidian';

export type GraphicsQuality = 'high' | 'balanced' | 'fallback';

export type BallGroup = 'solid' | 'stripe';

export interface Quaternion {
  w: number;
  x: number;
  y: number;
  z: number;
}

export interface BallState {
  id: number; // 0 = cue ball, 1-7 = solid, 8 = eight ball, 9-15 = stripe
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  sinking: boolean;
  sinkProgress: number; // 0 -> 1 animation into pocket well
  sinkPocketX: number;
  sinkPocketY: number;
  pocketOrder: number; // sequence order for right-side chrome return rail
  quat: Quaternion;
  isStripe: boolean;
}

export interface SpinOffset {
  x: number; // -1 (left) to +1 (right)
  y: number; // -1 (back/draw) to +1 (top/follow)
}

export interface ShotRecord {
  firstContactBallId: number | null;
  pocketedBallIds: number[];
  hitRailAfterContact: boolean;
  scratched: boolean;
  shooter: 0 | 1;
}

export interface AimPrediction {
  hitX: number;
  hitY: number;
  hitType: 'ball' | 'rail' | 'none';
  targetBallId: number | null;
  targetDirX: number;
  targetDirY: number;
  cueDeflectX: number;
  cueDeflectY: number;
  isLegalTarget: boolean;
}

export interface PlayerInfo {
  name: string;
  group: BallGroup | null;
  avatarColor: string;
  initials: string;
  isAi: boolean;
}

export interface GameSettings {
  mode: GameMode;
  aiDifficulty: AiDifficulty;
  tableTheme: TableThemeId;
  graphicsQuality: GraphicsQuality;
  soundEnabled: boolean;
  musicEnabled: boolean;
  showAimGuide: boolean;
  player1Name: string;
  player2Name: string;
}

export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  ballsPocketed: number;
  bestStreak: number;
  currentStreak: number;
}

export interface GameOverSummary {
  winner: 0 | 1 | null;
  winnerName: string;
  reason: string;
  shotsTaken: number;
  foulsCommitted: number;
  ballsPocketedByP1: number;
  ballsPocketedByP2: number;
}

export interface MatchSnapshot {
  balls: BallState[];
  currentPlayer: 0 | 1;
  players: [PlayerInfo, PlayerInfo];
  tableOpen: boolean;
  isBreakShot: boolean;
  ballInHand: boolean;
  ballInHandBehindLine: boolean;
  turnCount: number;
  shotsTaken: number;
  foulsCommitted: number;
  pocketedCount: [number, number];
  bannerMessage: string;
  bannerTone: 'info' | 'good' | 'foul';
  gameOver: GameOverSummary | null;
}
