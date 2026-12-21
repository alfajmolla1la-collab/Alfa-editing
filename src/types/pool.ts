export type AppScreen =
  | 'LOGIN'
  | 'HOME_LOBBY'
  | 'MATCH_LOBBY'
  | 'PROFILE'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export type LobbyModal =
  | 'none'
  | 'cues'
  | 'shop'
  | 'missions'
  | 'rewards'
  | 'leaderboard'
  | 'seasons'
  | 'events'
  | 'minigames'
  | 'tables'
  | 'clubs'
  | 'inbox';

export type GameMode = 'vs_ai' | 'local_2p' | 'practice' | 'offline';

export type AiDifficulty = 'easy' | 'medium' | 'hard';

export type TableThemeId =
  | 'royal_purple'
  | 'emerald'
  | 'tour_blue'
  | 'obsidian'
  | 'crimson_filigree'
  | 'arctic_maple';

export type GraphicsQuality = 'high' | 'balanced' | 'fallback';

export type BallSpeedMode = 'slow' | 'normal' | 'fast' | 'ultra_fast';

export type BallGroup = 'solid' | 'stripe';

export type CueTier = 'classic' | 'pro' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type CueEffectStyle =
  | 'auto'
  | 'fire'
  | 'lightning'
  | 'golden'
  | 'diamond'
  | 'neon'
  | 'rainbow'
  | 'crown';

export type RingRarity =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'diamond'
  | 'emerald'
  | 'ruby'
  | 'legendary'
  | 'seasonal';

export interface LinkedProviderProfile {
  providerId: string;
  email?: string;
  name?: string;
  avatarUrl?: string;
  linkedAt: number;
}

export interface LinkedProviders {
  google?: LinkedProviderProfile;
  facebook?: LinkedProviderProfile;
}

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

export interface CueDesign {
  id: string;
  index: number;
  name: string;
  tier: CueTier;
  baseForce: number; // 1..10
  baseAim: number; // 1..10
  baseSpin: number; // 1..10
  baseTime: number; // 1..10
  priceCoins: number;
  priceCash: number;
  maxLevel: number;
  shaftColor: string;
  shaftShade: string;
  collarColor: string;
  buttPrimary: string;
  buttSecondary: string;
  inlayColor: string;
  tipColor: string;
  glowColor: string | null;
  effectStyle?: Exclude<CueEffectStyle, 'auto'>;
  description?: string;
}

export interface CueEffectiveStats {
  force: number;
  aim: number;
  spin: number;
  time: number;
  forceMult: number;
  aimLengthMult: number;
  spinMult: number;
}

export interface TourArena {
  id: string;
  name: string;
  subtitle: string;
  entryFee: number;
  prize: number;
  trophyTarget: number;
  trophyWin: number;
  trophyLoss: number;
  aiDifficulty: AiDifficulty;
  theme: TableThemeId;
  ruleLabel: string;
  cardFrom: string;
  cardTo: string;
  accentColor: string;
  ringName: string;
  ringColor: string;
  ringGem: string;
  ringBadge: string;
  ringRarity?: RingRarity;
  ringWinsRequired?: number; // 5 or 6 verified match wins
  featuredCueId?: string;
  isFixed?: boolean;
  minLevel?: number;
}

export interface ChestSlot {
  slotIndex: number;
  tier: 'classic' | 'rare' | 'epic';
  unlockAtMs: number; // 0 if empty, <= Date.now() if ready to open
  durationSec: number;
  empty: boolean;
}

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardCash: number;
  rewardXp: number;
  claimed: boolean;
  period?: 'daily' | 'weekly';
  metric: 'pocket_balls' | 'win_matches' | 'play_matches' | 'use_spin' | 'power_shots' | 'practice_shots';
}

export interface MatchHistoryRecord {
  matchId: string;
  timestamp: number;
  tableName: string;
  mode: GameMode;
  opponentName: string;
  result: 'win' | 'loss';
  entryFee: number;
  prizeCoins: number;
  coinsDelta: number;
  ballsPocketed: number;
  shotsTaken: number;
  foulsCommitted: number;
}

export interface TrophyMilestone {
  trophiesRequired: number;
  label: string;
  rewardCoins: number;
  rewardCash: number;
  rewardCueId?: string;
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
  ballSpeed: BallSpeedMode;
  cuePowerPercent: number; // 1 to 100
  aimSensitivity: number; // 0.25 to 2.0
  animationsEnabled: boolean;
  effectIntensity: number; // 0 to 100
  cueEffectOverride: CueEffectStyle;
  soundEnabled: boolean;
  musicEnabled: boolean;
  showAimGuide: boolean;
  player1Name: string;
  player2Name: string;
}

export interface PlayerClub {
  id: string;
  name: string;
  tag: string;
  badgeColor: string;
  createdAt: number;
  memberCount: number;
  trophies: number;
}

export interface PlayerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  ballsPocketed: number;
  bestStreak: number;
  currentStreak: number;
  // Extended RPG / Lobby progression
  coins: number;
  cash: number;
  xp: number;
  level: number;
  trophies: number;
  winChips: number;
  uid: string;
  sid: string;
  avatarId: string;
  unlockedAvatarIds: string[];
  bannerId: string;
  unlockedBannerIds: string[];
  frameId: string;
  unlockedFrameIds: string[];
  schemaVersion: number;
  rings: string[]; // tour IDs or special ring IDs claimed/owned
  claimableRings: string[]; // rings whose win requirement (5/5 or 6/6) is met, ready to claim
  equippedRingId: string | null;
  ringWinsByTour: Record<string, number>;
  tourTrophies: Record<string, number>;
  equippedCueId: string;
  cueLevels: Record<string, number>; // cueId -> level (1..maxLevel)
  chests: ChestSlot[];
  dailyStreakDay: number;
  lastDailyClaimDate: string;
  missions: DailyMission[];
  claimedTrophyMilestones: number[];
  seasonXp: number;
  seasonClaimedTiers: number[];
  poolPassPremium: boolean;
  seasonPremiumClaimedTiers: number[];
  lastSpinDate: string;
  activeTourId: string;
  selectedStickerId: string;
  unlockedStickerIds: string[];
  customEntryFeeByTour: Record<string, number>;
  matchHistory: MatchHistoryRecord[];
  processedMatchIds: string[];
  claimedInboxIds: string[];
  club: PlayerClub | null;
  unlockedTableSkins: TableThemeId[];
  linkedProviders: LinkedProviders;
}

export interface GameOverSummary {
  winner: 0 | 1 | null;
  winnerName: string;
  reason: string;
  shotsTaken: number;
  foulsCommitted: number;
  ballsPocketedByP1: number;
  ballsPocketedByP2: number;
  coinsDelta: number;
  trophiesDelta: number;
  xpEarned: number;
  ringEarnedName: string | null;
  ringClaimableId?: string | null;
  ringProgressText?: string | null;
  chestEarned: boolean;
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
  entryFee: number;
  prizeCoins: number;
  tourId: string | null;
  matchId: string;
  speedOverride?: BallSpeedMode;
}
