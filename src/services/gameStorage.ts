import {
  DEFAULT_GAMES,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
} from '../data/gamespaceDefaults';
import {
  AppPreferences,
  GameSessionRecord,
  ManagedGame,
  PlayerProfile,
} from '../types/gamespace';

const KEYS = {
  games: 'alfaj_gs_games_v1',
  sessions: 'alfaj_gs_sessions_v1',
  profile: 'alfaj_gs_profile_v1',
  preferences: 'alfaj_gs_preferences_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadGames(): ManagedGame[] {
  const list = readJson<ManagedGame[]>(KEYS.games, []);
  if (!Array.isArray(list) || list.length === 0) return DEFAULT_GAMES;
  return list;
}

export function saveGames(games: ManagedGame[]): void {
  writeJson(KEYS.games, games);
}

export function loadSessions(): GameSessionRecord[] {
  const list = readJson<GameSessionRecord[]>(KEYS.sessions, []);
  return Array.isArray(list) ? list : [];
}

export function saveSessions(sessions: GameSessionRecord[]): void {
  writeJson(KEYS.sessions, sessions.slice(0, 60));
}

export function loadProfile(): PlayerProfile {
  return { ...DEFAULT_PROFILE, ...readJson<Partial<PlayerProfile>>(KEYS.profile, {}) };
}

export function saveProfile(profile: PlayerProfile): void {
  writeJson(KEYS.profile, profile);
}

export function loadPreferences(): AppPreferences {
  return {
    ...DEFAULT_PREFERENCES,
    ...readJson<Partial<AppPreferences>>(KEYS.preferences, {}),
  };
}

export function savePreferences(prefs: AppPreferences): void {
  writeJson(KEYS.preferences, prefs);
}

export function clearAllLauncherData(): void {
  Object.values(KEYS).forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      // ignore
    }
  });
}
