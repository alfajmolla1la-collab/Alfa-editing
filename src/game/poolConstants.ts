import { BallSpeedMode, BallState, GameSettings, TableThemeId } from '../types/pool';

// Standard 2:1 tournament table logical coordinates scaled to fill 100% of available landscape viewport
export const TABLE_W = 1000;
export const TABLE_H = 500;
export const RAIL_THICKNESS = 42;
export const BALL_R = 17;
export const HEAD_STRING_X = 250;
export const FOOT_SPOT_X = 740;
export const FOOT_SPOT_Y = 250;
export const MAX_SHOT_SPEED = 1480; // brisk, smooth tournament shot force
export const MIN_SHOT_SPEED = 110;

export interface BallSpeedConfig {
  id: BallSpeedMode;
  label: string;
  shortLabel: string;
  speedMult: number;
  dragPerFrame: number; // 60Hz natural rolling deceleration
  stopSpeed: number;
  railRestitution: number;
}

export const BALL_SPEED_CONFIGS: Record<BallSpeedMode, BallSpeedConfig> = {
  slow: {
    id: 'slow',
    label: 'Slow',
    shortLabel: '0.92×',
    speedMult: 0.92,
    dragPerFrame: 0.9888,
    stopSpeed: 5.5,
    railRestitution: 0.81,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: '1.22×',
    speedMult: 1.22,
    dragPerFrame: 0.9874,
    stopSpeed: 6.2,
    railRestitution: 0.83,
  },
  fast: {
    id: 'fast',
    label: 'Fast',
    shortLabel: '1.50×',
    speedMult: 1.50,
    dragPerFrame: 0.9888,
    stopSpeed: 7.0,
    railRestitution: 0.85,
  },
  ultra_fast: {
    id: 'ultra_fast',
    label: 'Fast+',
    shortLabel: '1.72×',
    speedMult: 1.72,
    dragPerFrame: 0.9896,
    stopSpeed: 7.8,
    railRestitution: 0.86,
  },
};

export interface PocketDef {
  id: number;
  x: number;
  y: number;
  radius: number;
  isCorner: boolean;
}

export const POCKETS: PocketDef[] = [
  { id: 0, x: 4, y: 4, radius: 33, isCorner: true },
  { id: 1, x: TABLE_W / 2, y: -5, radius: 31, isCorner: false },
  { id: 2, x: TABLE_W - 4, y: 4, radius: 33, isCorner: true },
  { id: 3, x: 4, y: TABLE_H - 4, radius: 33, isCorner: true },
  { id: 4, x: TABLE_W / 2, y: TABLE_H + 5, radius: 31, isCorner: false },
  { id: 5, x: TABLE_W - 4, y: TABLE_H - 4, radius: 33, isCorner: true },
];

export interface BallStyle {
  id: number;
  color: string;
  label: string;
  isStripe: boolean;
}

export const BALL_STYLES: Record<number, BallStyle> = {
  0: { id: 0, color: '#F9F9F5', label: '', isStripe: false },
  1: { id: 1, color: '#F5C400', label: '1', isStripe: false },
  2: { id: 2, color: '#1458C4', label: '2', isStripe: false },
  3: { id: 3, color: '#D62828', label: '3', isStripe: false },
  4: { id: 4, color: '#6D28B8', label: '4', isStripe: false },
  5: { id: 5, color: '#F26419', label: '5', isStripe: false },
  6: { id: 6, color: '#0E7C3A', label: '6', isStripe: false },
  7: { id: 7, color: '#7F1D1D', label: '7', isStripe: false },
  8: { id: 8, color: '#111216', label: '8', isStripe: false },
  9: { id: 9, color: '#F5C400', label: '9', isStripe: true },
  10: { id: 10, color: '#1458C4', label: '10', isStripe: true },
  11: { id: 11, color: '#D62828', label: '11', isStripe: true },
  12: { id: 12, color: '#6D28B8', label: '12', isStripe: true },
  13: { id: 13, color: '#F26419', label: '13', isStripe: true },
  14: { id: 14, color: '#0E7C3A', label: '14', isStripe: true },
  15: { id: 15, color: '#7F1D1D', label: '15', isStripe: true },
};

export interface TableThemeConfig {
  id: TableThemeId;
  label: string;
  feltBase: string;
  feltCenter: string;
  feltEdge: string;
  cushionColor: string;
  railWoodOuter: string;
  railWoodInner: string;
  railGrain: string;
  trimGold: string;
  trimHighlight: string;
  bgOuter: string;
  bgInner: string;
}

export const TABLE_THEMES: Record<TableThemeId, TableThemeConfig> = {
  royal_purple: {
    id: 'royal_purple',
    label: 'Royal Purple',
    feltBase: '#6A3F93',
    feltCenter: '#8E5CC2',
    feltEdge: '#442068',
    cushionColor: '#4B2372',
    railWoodOuter: '#2A1242',
    railWoodInner: '#6D34A8',
    railGrain: 'rgba(20,5,35,0.28)',
    trimGold: '#94A3B8',
    trimHighlight: '#F1F5F9',
    bgOuter: '#141E36',
    bgInner: '#1E2D4D',
  },
  tour_blue: {
    id: 'tour_blue',
    label: 'Pro Blue',
    feltBase: '#1F73A6',
    feltCenter: '#3CA4D6',
    feltEdge: '#10496E',
    cushionColor: '#15547A',
    railWoodOuter: '#5D181A',
    railWoodInner: '#9B2C2E',
    railGrain: 'rgba(35,6,6,0.28)',
    trimGold: '#8FA2B2',
    trimHighlight: '#DCE6F0',
    bgOuter: '#141B29',
    bgInner: '#24314A',
  },
  emerald: {
    id: 'emerald',
    label: 'Classic Green',
    feltBase: '#0F743D',
    feltCenter: '#1EA657',
    feltEdge: '#074422',
    cushionColor: '#0A552C',
    railWoodOuter: '#4D2312',
    railWoodInner: '#824020',
    railGrain: 'rgba(30,12,4,0.26)',
    trimGold: '#C99F42',
    trimHighlight: '#F2DE9F',
    bgOuter: '#0D1916',
    bgInner: '#182D26',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Midnight Slate',
    feltBase: '#1B312B',
    feltCenter: '#2A4E43',
    feltEdge: '#0E1A16',
    cushionColor: '#142620',
    railWoodOuter: '#1F2228',
    railWoodInner: '#3A404B',
    railGrain: 'rgba(0,0,0,0.26)',
    trimGold: '#7C8794',
    trimHighlight: '#CBD5E1',
    bgOuter: '#090D12',
    bgInner: '#141C26',
  },
  crimson_filigree: {
    id: 'crimson_filigree',
    label: 'Crimson Filigree',
    feltBase: '#8E1616',
    feltCenter: '#C42B1C',
    feltEdge: '#4A0808',
    cushionColor: '#690E0E',
    railWoodOuter: '#3B0F0E',
    railWoodInner: '#78221D',
    railGrain: 'rgba(20,2,2,0.34)',
    trimGold: '#9CA3AF',
    trimHighlight: '#F8FAFC',
    bgOuter: '#14090D',
    bgInner: '#2B131C',
  },
  arctic_maple: {
    id: 'arctic_maple',
    label: 'Arctic Maple',
    feltBase: '#C8D6E5',
    feltCenter: '#EEF4FA',
    feltEdge: '#8CA3BC',
    cushionColor: '#7A96B5',
    railWoodOuter: '#1E3A8A',
    railWoodInner: '#E2E8F0',
    railGrain: 'rgba(15,23,42,0.16)',
    trimGold: '#CBD5E1',
    trimHighlight: '#FFFFFF',
    bgOuter: '#0C1628',
    bgInner: '#1D3354',
  },
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  mode: 'vs_ai',
  aiDifficulty: 'medium',
  tableTheme: 'royal_purple',
  graphicsQuality: 'balanced',
  ballSpeed: 'normal',
  cuePowerPercent: 100,
  aimSensitivity: 1.0,
  animationsEnabled: true,
  effectIntensity: 85,
  cueEffectOverride: 'auto',
  soundEnabled: true,
  musicEnabled: false,
  showAimGuide: true,
  player1Name: 'Alfaj',
  player2Name: 'Guest 2',
};

function randomQuat(seed: number) {
  const a = (seed * 1.13) % (Math.PI * 2);
  const b = (seed * 0.71) % (Math.PI * 2);
  const cx = Math.cos(a / 2);
  const sx = Math.sin(a / 2);
  const cy = Math.cos(b / 2);
  const sy = Math.sin(b / 2);
  return {
    w: cx * cy,
    x: sx * cy,
    y: cx * sy,
    z: -sx * sy,
  };
}

export function createInitialRack(): BallState[] {
  const balls: BallState[] = [
    {
      id: 0,
      x: HEAD_STRING_X - 10,
      y: TABLE_H / 2,
      vx: 0,
      vy: 0,
      pocketed: false,
      sinking: false,
      sinkProgress: 0,
      sinkPocketX: 0,
      sinkPocketY: 0,
      pocketOrder: -1,
      quat: { w: 1, x: 0, y: 0, z: 0 },
      isStripe: false,
    },
  ];

  const rackIds = [
    1,
    9, 2,
    3, 8, 10,
    11, 4, 12, 5,
    6, 13, 14, 7, 15,
  ];

  const dx = BALL_R * Math.sqrt(3) + 0.35;
  const dy = BALL_R * 2 + 0.35;
  let idx = 0;

  for (let row = 0; row < 5; row++) {
    const startX = FOOT_SPOT_X + row * dx;
    const startY = FOOT_SPOT_Y - (row * dy) / 2;
    for (let col = 0; col <= row; col++) {
      const id = rackIds[idx++];
      balls.push({
        id,
        x: startX,
        y: startY + col * dy,
        vx: 0,
        vy: 0,
        pocketed: false,
        sinking: false,
        sinkProgress: 0,
        sinkPocketX: 0,
        sinkPocketY: 0,
        pocketOrder: -1,
        quat: randomQuat(id),
        isStripe: id >= 9,
      });
    }
  }

  return balls;
}
