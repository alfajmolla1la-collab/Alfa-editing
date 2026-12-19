import { DEFAULT_GAME_SETTINGS } from '../game/poolConstants';
import { GameSettings, PlayerStats } from '../types/pool';

const SETTINGS_KEY = 'alfaj_pool_settings_v1';
const STATS_KEY = 'alfaj_pool_stats_v1';

export const DEFAULT_STATS: PlayerStats = {
  matchesPlayed: 0,
  wins: 0,
  losses: 0,
  ballsPocketed: 0,
  bestStreak: 0,
  currentStreak: 0,
};

export function loadPoolSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_GAME_SETTINGS;
    return { ...DEFAULT_GAME_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return DEFAULT_GAME_SETTINGS;
  }
}

export function savePoolSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors on restricted webviews
  }
}

export function loadPoolStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<PlayerStats>) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function savePoolStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}
