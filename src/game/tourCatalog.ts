import { DailyMission, TourArena, TrophyMilestone } from '../types/pool';

export interface AvatarOption {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  symbol: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'cyber-8', label: 'Viper', bgFrom: '#F59E0B', bgTo: '#B45309', accent: '#22C55E', symbol: '8' },
  { id: 'emerald-pro', label: 'Shark', bgFrom: '#10B981', bgTo: '#065F46', accent: '#FDE047', symbol: '♠' },
  { id: 'neon-crown', label: 'Monarch', bgFrom: '#8B5CF6', bgTo: '#4C1D95', accent: '#F472B6', symbol: '♛' },
  { id: 'ice-ace', label: 'Glacier', bgFrom: '#0EA5E9', bgTo: '#1E3A8A', accent: '#67E8F9', symbol: '♦' },
  { id: 'flame-king', label: 'Inferno', bgFrom: '#EF4444', bgTo: '#7F1D1D', accent: '#FBBF24', symbol: '★' },
  { id: 'shadow-fox', label: 'Phantom', bgFrom: '#334155', bgTo: '#0F172A', accent: '#34D399', symbol: '◈' },
];

export const TOUR_ARENAS: TourArena[] = [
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
      rewardCoins: 4000,
      rewardCash: 3,
      rewardXp: 120,
      claimed: false,
      metric: 'pocket_balls',
    },
    {
      id: 'm-play-2',
      title: 'Complete 2 matches',
      target: 2,
      progress: 0,
      rewardCoins: 6000,
      rewardCash: 4,
      rewardXp: 180,
      claimed: false,
      metric: 'play_matches',
    },
    {
      id: 'm-win-1',
      title: 'Win 1 match vs AI',
      target: 1,
      progress: 0,
      rewardCoins: 8500,
      rewardCash: 6,
      rewardXp: 240,
      claimed: false,
      metric: 'win_matches',
    },
    {
      id: 'm-spin-3',
      title: 'Use Cue Spin English 3 times',
      target: 3,
      progress: 0,
      rewardCoins: 3500,
      rewardCash: 2,
      rewardXp: 100,
      claimed: false,
      metric: 'use_spin',
    },
    {
      id: 'm-power-3',
      title: 'Take 3 strong shots (80%+ power)',
      target: 3,
      progress: 0,
      rewardCoins: 5000,
      rewardCash: 3,
      rewardXp: 150,
      claimed: false,
      metric: 'power_shots',
    },
    {
      id: 'm-practice-5',
      title: 'Pot 5 balls in Practice Mode',
      target: 5,
      progress: 0,
      rewardCoins: 3000,
      rewardCash: 2,
      rewardXp: 90,
      claimed: false,
      metric: 'practice_shots',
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

export const SEASON_PASS_TIERS = [
  { tier: 1, xpNeeded: 100, coins: 4000, cash: 2 },
  { tier: 2, xpNeeded: 250, coins: 8000, cash: 4 },
  { tier: 3, xpNeeded: 450, coins: 15000, cash: 6 },
  { tier: 4, xpNeeded: 700, coins: 25000, cash: 10 },
  { tier: 5, xpNeeded: 1000, coins: 50000, cash: 18 },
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
