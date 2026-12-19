import { DailyMission, TourArena, TrophyMilestone } from '../types/pool';

export interface AvatarOption {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  symbol: string;
  imageUrl?: string;
  tier?: 'starter' | 'premium';
}

export interface ProfileBannerDef {
  id: string;
  name: string;
  gradient: string;
  accent: string;
  tier: 'starter' | 'rare' | 'epic' | 'legendary';
}

export interface ProfileFrameDef {
  id: string;
  name: string;
  borderClass: string;
  ringColor: string;
  glow: string;
  tier: 'starter' | 'rare' | 'epic' | 'legendary';
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'king-hustler', label: '8 Ball King', bgFrom: '#10B981', bgTo: '#064E3B', accent: '#FACC15', symbol: '♛', imageUrl: '/assets/pool/avatar-king.jpg', tier: 'starter' },
  { id: 'queen-shark', label: 'Purple Queen', bgFrom: '#9333EA', bgTo: '#3B0764', accent: '#F472B6', symbol: '♠', imageUrl: '/assets/pool/avatar-queen.jpg', tier: 'starter' },
  { id: 'neon-viper', label: 'Neon Viper', bgFrom: '#059669', bgTo: '#1E1B4B', accent: '#22D3EE', symbol: '8', imageUrl: '/assets/pool/avatar-viper.jpg', tier: 'premium' },
  { id: 'royal-phantom', label: 'Royal Phantom', bgFrom: '#581C87', bgTo: '#09090B', accent: '#FDE047', symbol: '◈', imageUrl: '/assets/pool/avatar-phantom.jpg', tier: 'premium' },
  { id: 'cyber-8', label: 'Classic 8', bgFrom: '#F59E0B', bgTo: '#B45309', accent: '#22C55E', symbol: '8', tier: 'starter' },
  { id: 'emerald-pro', label: 'Shark', bgFrom: '#10B981', bgTo: '#065F46', accent: '#FDE047', symbol: '♠', tier: 'starter' },
  { id: 'neon-crown', label: 'Monarch', bgFrom: '#8B5CF6', bgTo: '#4C1D95', accent: '#F472B6', symbol: '♛', tier: 'starter' },
  { id: 'ice-ace', label: 'Glacier', bgFrom: '#0EA5E9', bgTo: '#1E3A8A', accent: '#67E8F9', symbol: '♦', tier: 'starter' },
];

export const PROFILE_BANNERS: ProfileBannerDef[] = [
  { id: 'royal-purple', name: 'Royal Purple Arena', gradient: 'linear-gradient(135deg, #4C1D95 0%, #1E1B4B 55%, #0F172A 100%)', accent: '#C084FC', tier: 'starter' },
  { id: 'emerald-hall', name: 'Emerald Lounge', gradient: 'linear-gradient(135deg, #065F46 0%, #064E3B 55%, #022C22 100%)', accent: '#34D399', tier: 'starter' },
  { id: 'gold-monarch', name: 'Golden Crown', gradient: 'linear-gradient(135deg, #B45309 0%, #78350F 55%, #1C1917 100%)', accent: '#FACC15', tier: 'rare' },
  { id: 'sapphire-pro', name: 'Sapphire Championship', gradient: 'linear-gradient(135deg, #0369A1 0%, #1E3A8A 55%, #0F172A 100%)', accent: '#38BDF8', tier: 'rare' },
  { id: 'crimson-dragon', name: 'Crimson Inferno', gradient: 'linear-gradient(135deg, #991B1B 0%, #4C0519 55%, #09090B 100%)', accent: '#FB7185', tier: 'epic' },
  { id: 'mythic-galaxy', name: '200M King Galaxy', gradient: 'linear-gradient(135deg, #6D28D9 0%, #BE185D 50%, #CA8A04 100%)', accent: '#FDE047', tier: 'legendary' },
];

export const PROFILE_FRAMES: ProfileFrameDef[] = [
  { id: 'gold-basic', name: 'Classic Gold', borderClass: 'border-amber-400', ringColor: '#FACC15', glow: 'rgba(250,204,21,0.35)', tier: 'starter' },
  { id: 'silver-chrome', name: 'Chrome Silver', borderClass: 'border-slate-200', ringColor: '#E2E8F0', glow: 'rgba(226,232,240,0.45)', tier: 'starter' },
  { id: 'emerald-vip', name: 'Emerald VIP', borderClass: 'border-emerald-400', ringColor: '#34D399', glow: 'rgba(52,211,153,0.5)', tier: 'rare' },
  { id: 'sapphire-ice', name: 'Sapphire Ice', borderClass: 'border-sky-300', ringColor: '#38BDF8', glow: 'rgba(56,189,248,0.55)', tier: 'rare' },
  { id: 'royal-amethyst', name: 'Royal Amethyst', borderClass: 'border-fuchsia-400', ringColor: '#E879F9', glow: 'rgba(232,121,249,0.6)', tier: 'epic' },
  { id: 'king-mythic', name: '8 Ball King Crown', borderClass: 'border-yellow-200', ringColor: '#FDE047', glow: 'rgba(253,224,71,0.75)', tier: 'legendary' },
];

export const TOUR_ARENAS: TourArena[] = [
  {
    id: 'table-200m',
    name: '200M KING TABLE',
    subtitle: 'Grand King Championship',
    entryFee: 200_000_000,
    prize: 400_000_000,
    trophyTarget: 1500,
    trophyWin: 120,
    trophyLoss: 45,
    aiDifficulty: 'hard',
    theme: 'royal_purple',
    ruleLabel: '200M Entry · King Rules',
    cardFrom: '#A21CAF',
    cardTo: '#1E1B4B',
    accentColor: '#FDE047',
    ringName: '200M King Ring',
    ringColor: '#FDE047',
    ringGem: '#EC4899',
    ringBadge: '200M',
    featuredCueId: 'cue-royal-reign',
  },
  {
    id: 'table-100m',
    name: '100M TABLE',
    subtitle: 'Diamond Pro Masters',
    entryFee: 100_000_000,
    prize: 200_000_000,
    trophyTarget: 1100,
    trophyWin: 95,
    trophyLoss: 35,
    aiDifficulty: 'hard',
    theme: 'tour_blue',
    ruleLabel: '100M Entry · Diamond Cloth',
    cardFrom: '#1D4ED8',
    cardTo: '#090D16',
    accentColor: '#67E8F9',
    ringName: '100M Diamond Ring',
    ringColor: '#67E8F9',
    ringGem: '#3B82F6',
    ringBadge: '100M',
    featuredCueId: 'cue-094',
  },
  {
    id: 'table-50m',
    name: '50M TABLE',
    subtitle: 'Emerald High-Roller VIP',
    entryFee: 50_000_000,
    prize: 100_000_000,
    trophyTarget: 750,
    trophyWin: 80,
    trophyLoss: 30,
    aiDifficulty: 'hard',
    theme: 'emerald',
    ruleLabel: '50M Entry · VIP Felt',
    cardFrom: '#047857',
    cardTo: '#052E16',
    accentColor: '#FACC15',
    ringName: '50M Emerald VIP Ring',
    ringColor: '#FACC15',
    ringGem: '#10B981',
    ringBadge: '50M',
    featuredCueId: 'cue-072',
  },
  {
    id: 'table-1m',
    name: '1M TABLE',
    subtitle: 'Pro Emerald High-Stakes',
    entryFee: 1_000_000,
    prize: 2_000_000,
    trophyTarget: 120,
    trophyWin: 25,
    trophyLoss: 10,
    aiDifficulty: 'easy',
    theme: 'emerald',
    ruleLabel: '1M Entry · Classic 8-Ball',
    cardFrom: '#15803D',
    cardTo: '#064E3B',
    accentColor: '#4ADE80',
    ringName: '1M Emerald Ring',
    ringColor: '#4ADE80',
    ringGem: '#FDE047',
    ringBadge: '1M',
  },
  {
    id: 'table-5m',
    name: '5M TABLE',
    subtitle: 'Championship Pro Blue',
    entryFee: 5_000_000,
    prize: 10_000_000,
    trophyTarget: 260,
    trophyWin: 40,
    trophyLoss: 15,
    aiDifficulty: 'medium',
    theme: 'tour_blue',
    ruleLabel: '5M Entry · Pro Blue Felt',
    cardFrom: '#0284C7',
    cardTo: '#172554',
    accentColor: '#38BDF8',
    ringName: '5M Sapphire Ring',
    ringColor: '#38BDF8',
    ringGem: '#C084FC',
    ringBadge: '5M',
  },
  {
    id: 'table-10m',
    name: '10M TABLE',
    subtitle: 'Royal Legend VIP Arena',
    entryFee: 10_000_000,
    prize: 20_000_000,
    trophyTarget: 500,
    trophyWin: 65,
    trophyLoss: 25,
    aiDifficulty: 'hard',
    theme: 'royal_purple',
    ruleLabel: '10M Entry · Royal Purple',
    cardFrom: '#7E22CE',
    cardTo: '#1E1B4B',
    accentColor: '#E879F9',
    ringName: '10M Royal Ring',
    ringColor: '#E2E8F0',
    ringGem: '#A855F7',
    ringBadge: '10M',
    featuredCueId: 'cue-royal-reign',
  },
  {
    id: 'london',
    name: 'LONDON PUB',
    subtitle: 'Beginner Championship',
    entryFee: 500,
    prize: 1000,
    trophyTarget: 40,
    trophyWin: 12,
    trophyLoss: 4,
    aiDifficulty: 'easy',
    theme: 'emerald',
    ruleLabel: 'Classic 8-Ball Rules',
    cardFrom: '#15803D',
    cardTo: '#052E16',
    accentColor: '#4ADE80',
    ringName: 'Beginner Ring',
    ringColor: '#F59E0B',
    ringGem: '#9333EA',
    ringBadge: 'LDN',
  },
  {
    id: 'sydney',
    name: 'SYDNEY OPEN',
    subtitle: 'Harbor Marina Cup',
    entryFee: 2500,
    prize: 5000,
    trophyTarget: 80,
    trophyWin: 16,
    trophyLoss: 6,
    aiDifficulty: 'easy',
    theme: 'tour_blue',
    ruleLabel: 'Open Table · Fast Play',
    cardFrom: '#0284C7',
    cardTo: '#0C4A6E',
    accentColor: '#38BDF8',
    ringName: 'Sydney Ring',
    ringColor: '#38BDF8',
    ringGem: '#FDE047',
    ringBadge: 'SYD',
  },
  {
    id: 'lisbon',
    name: 'LISBON CLASSIC',
    subtitle: 'Atlantic Cue Series',
    entryFee: 10000,
    prize: 20000,
    trophyTarget: 140,
    trophyWin: 20,
    trophyLoss: 8,
    aiDifficulty: 'medium',
    theme: 'emerald',
    ruleLabel: 'Standard Tournament',
    cardFrom: '#0D9488',
    cardTo: '#134E4A',
    accentColor: '#2DD4BF',
    ringName: 'Lisbon Ring',
    ringColor: '#E2E8F0',
    ringGem: '#0EA5E9',
    ringBadge: 'LIS',
  },
  {
    id: 'seoul',
    name: 'SEOUL K-POP CUP',
    subtitle: 'Neon Championship',
    entryFee: 25000,
    prize: 50000,
    trophyTarget: 220,
    trophyWin: 24,
    trophyLoss: 10,
    aiDifficulty: 'medium',
    theme: 'obsidian',
    ruleLabel: 'Call Pocket on 8-Ball',
    cardFrom: '#C026D3',
    cardTo: '#4A044E',
    accentColor: '#F472B6',
    ringName: 'Seoul K-Pop Ring',
    ringColor: '#FBCFE8',
    ringGem: '#EC4899',
    ringBadge: 'KOR',
  },
  {
    id: 'berlin',
    name: 'BERLIN MASTERS',
    subtitle: 'Pro Cushion Arena',
    entryFee: 50000,
    prize: 100000,
    trophyTarget: 260,
    trophyWin: 28,
    trophyLoss: 12,
    aiDifficulty: 'hard',
    theme: 'emerald',
    ruleLabel: 'Bank Shot Mastery',
    cardFrom: '#16A34A',
    cardTo: '#064E3B',
    accentColor: '#86EFAC',
    ringName: 'Berlin Ring',
    ringColor: '#CBD5E1',
    ringGem: '#10B981',
    ringBadge: 'BER',
  },
  {
    id: 'mexico',
    name: 'MEXICO CITY',
    subtitle: 'Dead Championship',
    entryFee: 100000,
    prize: 200000,
    trophyTarget: 305,
    trophyWin: 34,
    trophyLoss: 15,
    aiDifficulty: 'hard',
    theme: 'obsidian',
    ruleLabel: 'High Stakes · Pro AI',
    cardFrom: '#CA8A04',
    cardTo: '#713F12',
    accentColor: '#FDE047',
    ringName: 'Aztec Gold Ring',
    ringColor: '#FACC15',
    ringGem: '#EF4444',
    ringBadge: 'MEX',
  },
  {
    id: 'vegas',
    name: 'ROYAL REIGN',
    subtitle: 'Grand Final Table',
    entryFee: 250000,
    prize: 500000,
    trophyTarget: 420,
    trophyWin: 45,
    trophyLoss: 20,
    aiDifficulty: 'hard',
    theme: 'tour_blue',
    ruleLabel: 'Championship Rules',
    cardFrom: '#4F46E5',
    cardTo: '#1E1B4B',
    accentColor: '#C4B5FD',
    ringName: 'Royal Reign Ring',
    ringColor: '#FDE047',
    ringGem: '#C084FC',
    ringBadge: 'VIP',
    featuredCueId: 'cue-royal-reign',
  },
];

export const TROPHY_MILESTONES: TrophyMilestone[] = [
  { trophiesRequired: 50, label: 'Rookie Breaker', rewardCoins: 5000, rewardCash: 5 },
  { trophiesRequired: 150, label: 'Club Contender', rewardCoins: 15000, rewardCash: 10 },
  { trophiesRequired: 350, label: 'City Champion', rewardCoins: 40000, rewardCash: 18 },
  { trophiesRequired: 650, label: 'Pro Hustler', rewardCoins: 85000, rewardCash: 25 },
  { trophiesRequired: 1100, label: 'Cue Legend', rewardCoins: 180000, rewardCash: 35 },
  { trophiesRequired: 1750, label: 'Royal Sovereign', rewardCoins: 350000, rewardCash: 50, rewardCueId: 'cue-royal-reign' },
];

export function createStarterMissions(): DailyMission[] {
  return [
    {
      id: 'm-pocket-5',
      title: 'Pot 5 balls in any match',
      target: 5,
      progress: 0,
      rewardCoins: 150000,
      rewardCash: 3,
      rewardXp: 120,
      claimed: false,
      period: 'daily',
      metric: 'pocket_balls',
    },
    {
      id: 'm-play-2',
      title: 'Complete 2 matches',
      target: 2,
      progress: 0,
      rewardCoins: 250000,
      rewardCash: 5,
      rewardXp: 180,
      claimed: false,
      period: 'daily',
      metric: 'play_matches',
    },
    {
      id: 'm-win-1',
      title: 'Win 1 match vs AI',
      target: 1,
      progress: 0,
      rewardCoins: 350000,
      rewardCash: 6,
      rewardXp: 240,
      claimed: false,
      period: 'daily',
      metric: 'win_matches',
    },
    {
      id: 'm-spin-3',
      title: 'Use Cue Spin English 3 times',
      target: 3,
      progress: 0,
      rewardCoins: 120000,
      rewardCash: 2,
      rewardXp: 100,
      claimed: false,
      period: 'daily',
      metric: 'use_spin',
    },
    {
      id: 'm-power-3',
      title: 'Take 3 strong shots (80%+ power)',
      target: 3,
      progress: 0,
      rewardCoins: 180000,
      rewardCash: 3,
      rewardXp: 150,
      claimed: false,
      period: 'daily',
      metric: 'power_shots',
    },
    {
      id: 'm-practice-5',
      title: 'Pot 5 balls in Practice Mode',
      target: 5,
      progress: 0,
      rewardCoins: 100000,
      rewardCash: 2,
      rewardXp: 90,
      claimed: false,
      period: 'daily',
      metric: 'practice_shots',
    },
    // Weekly High-Value Pool Pass Missions
    {
      id: 'w-pocket-25',
      title: 'Weekly: Pot 25 balls across matches',
      target: 25,
      progress: 0,
      rewardCoins: 1000000,
      rewardCash: 12,
      rewardXp: 350,
      claimed: false,
      period: 'weekly',
      metric: 'pocket_balls',
    },
    {
      id: 'w-win-5',
      title: 'Weekly: Win 5 matches',
      target: 5,
      progress: 0,
      rewardCoins: 2500000,
      rewardCash: 20,
      rewardXp: 500,
      claimed: false,
      period: 'weekly',
      metric: 'win_matches',
    },
    {
      id: 'w-power-12',
      title: 'Weekly: Fire 12 strong break/power shots',
      target: 12,
      progress: 0,
      rewardCoins: 1200000,
      rewardCash: 10,
      rewardXp: 300,
      claimed: false,
      period: 'weekly',
      metric: 'power_shots',
    },
  ];
}

export const DAILY_REWARDS_TABLE = [
  { day: 1, coins: 2500, cash: 2, label: '2.5K' },
  { day: 2, coins: 5000, cash: 3, label: '5K' },
  { day: 3, coins: 8000, cash: 5, label: '8K' },
  { day: 4, coins: 12000, cash: 6, label: '12K' },
  { day: 5, coins: 18000, cash: 8, label: '18K' },
  { day: 6, coins: 28000, cash: 12, label: '28K' },
  { day: 7, coins: 50000, cash: 25, label: '50K + Cash' },
];

export interface LeaderboardEntry {
  rank: number;
  name: string;
  country: string;
  level: number;
  trophies: number;
  winChips: number;
  isPlayer: boolean;
}

export function buildLeaderboard(playerName: string, level: number, trophies: number, winChips: number): LeaderboardEntry[] {
  const rivals = [
    { name: 'Vikram Pro', country: 'IN', level: 54, trophies: 2420, winChips: 4280000 },
    { name: 'SakuraCue', country: 'JP', level: 49, trophies: 1980, winChips: 3150000 },
    { name: 'Rahman88', country: 'BD', level: 46, trophies: 1750, winChips: 2490000 },
    { name: 'MarcusV', country: 'UK', level: 39, trophies: 1290, winChips: 1620000 },
    { name: 'ZoyaBreak', country: 'IN', level: 32, trophies: 880, winChips: 940000 },
    { name: 'LeoSpin', country: 'BR', level: 27, trophies: 620, winChips: 520000 },
    { name: 'Kareem9', country: 'AE', level: 18, trophies: 340, winChips: 210000 },
    { name: 'NovaBall', country: 'US', level: 12, trophies: 180, winChips: 95000 },
  ];

  const all = [
    ...rivals.map((r) => ({ ...r, isPlayer: false })),
    { name: playerName || 'Alfaj', country: 'YOU', level, trophies, winChips, isPlayer: true },
  ].sort((a, b) => b.trophies - a.trophies || b.winChips - a.winChips);

  return all.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export interface SpecialRingDef {
  id: string;
  name: string;
  badge: string;
  ringColor: string;
  ringGem: string;
  source: string;
}

export const SPECIAL_RINGS: SpecialRingDef[] = [
  {
    id: 'royal-purple-ring',
    name: 'Gothic 8 Ring',
    badge: '8Z',
    ringColor: '#E2E8F0',
    ringGem: '#9333EA',
    source: 'Royal Purple Starter Ring',
  },
  {
    id: 'pool-pass-ring',
    name: 'Pool Pass Ring',
    badge: 'PP',
    ringColor: '#FACC15',
    ringGem: '#38BDF8',
    source: 'Pool Pass Tier 2 Premium',
  },
  {
    id: 'mythic-pass-ring',
    name: 'Mythic Crown Ring',
    badge: '★',
    ringColor: '#FDE047',
    ringGem: '#EC4899',
    source: 'Pool Pass Tier 10 Premium',
  },
];

export interface PoolPassTierDef {
  tier: number;
  xpNeeded: number;
  coins: number;
  cash: number;
  freeCueId?: string;
  freeStickerId?: string;
  freeBox?: boolean;
  premiumCoins: number;
  premiumCash: number;
  premiumCueId?: string;
  premiumStickerId?: string;
  premiumRingId?: string;
  premiumBox?: boolean;
  premiumAvatarId?: string;
  premiumBannerId?: string;
  premiumFrameId?: string;
  label: string;
}

export const POOL_PASS_PREMIUM_COST_CASH = 35;
export const POOL_PASS_MAX_XP = 1500;

export const SEASON_PASS_TIERS: PoolPassTierDef[] = [
  { tier: 1, xpNeeded: 60, coins: 200_000, cash: 2, freeStickerId: 'chicken', premiumCoins: 750_000, premiumCash: 6, premiumCueId: 'cue-048', premiumBannerId: 'gold-monarch', label: 'Starter Kickoff' },
  { tier: 2, xpNeeded: 160, coins: 350_000, cash: 3, freeBox: true, premiumCoins: 1_000_000, premiumCash: 8, premiumRingId: 'pool-pass-ring', premiumFrameId: 'emerald-vip', premiumBox: true, label: 'Pass Ring' },
  { tier: 3, xpNeeded: 280, coins: 500_000, cash: 4, freeStickerId: 'clover', premiumCoins: 1_500_000, premiumCash: 10, premiumStickerId: 'crown', premiumAvatarId: 'neon-viper', label: 'Crown Crest' },
  { tier: 4, xpNeeded: 420, coins: 750_000, cash: 5, freeBox: true, premiumCoins: 2_000_000, premiumCash: 12, premiumBannerId: 'sapphire-pro', premiumBox: true, label: 'Treasure Box' },
  { tier: 5, xpNeeded: 580, coins: 1_000_000, cash: 6, freeCueId: 'cue-052', premiumCoins: 2_500_000, premiumCash: 15, premiumCueId: 'cue-072', premiumFrameId: 'sapphire-ice', label: 'Epic Cue Tier' },
  { tier: 6, xpNeeded: 760, coins: 1_250_000, cash: 8, freeStickerId: 'diamond', premiumCoins: 3_000_000, premiumCash: 18, premiumStickerId: 'lightning', premiumBannerId: 'crimson-dragon', label: 'High Roller' },
  { tier: 7, xpNeeded: 940, coins: 1_500_000, cash: 10, freeBox: true, premiumCoins: 4_000_000, premiumCash: 22, premiumAvatarId: 'royal-phantom', premiumBox: true, label: 'Elite Vault' },
  { tier: 8, xpNeeded: 1120, coins: 2_000_000, cash: 12, freeStickerId: 'flame8', premiumCoins: 5_000_000, premiumCash: 26, premiumStickerId: 'phoenix', premiumFrameId: 'royal-amethyst', label: 'Phoenix Seal' },
  { tier: 9, xpNeeded: 1320, coins: 3_000_000, cash: 15, freeBox: true, premiumCoins: 7_500_000, premiumCash: 35, premiumCueId: 'cue-094', premiumStickerId: 'dragon', label: 'Legendary Cue' },
  { tier: 10, xpNeeded: 1500, coins: 5_000_000, cash: 25, freeCueId: 'cue-060', premiumCoins: 12_000_000, premiumCash: 50, premiumCueId: 'cue-royal-reign', premiumRingId: 'mythic-pass-ring', premiumBannerId: 'mythic-galaxy', premiumFrameId: 'king-mythic', premiumStickerId: 'trophy_cup', label: 'King Finale' },
];

export const LUCKY_WHEEL_SLICES = [
  { label: '2K', coins: 2000, cash: 0, xp: 40, color: '#059669' },
  { label: '5K', coins: 5000, cash: 0, xp: 60, color: '#2563EB' },
  { label: '+5 Cash', coins: 0, cash: 5, xp: 80, color: '#9333EA' },
  { label: '10K', coins: 10000, cash: 0, xp: 90, color: '#D97706' },
  { label: '3K', coins: 3000, cash: 1, xp: 50, color: '#0D9488' },
  { label: '25K!', coins: 25000, cash: 3, xp: 150, color: '#DC2626' },
  { label: '7.5K', coins: 7500, cash: 0, xp: 75, color: '#4F46E5' },
  { label: '+10 Cash', coins: 2500, cash: 10, xp: 140, color: '#B45309' },
];

export function xpRequiredForLevel(level: number): number {
  return Math.round(350 + (level - 1) * 220);
}
