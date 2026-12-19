import { BallSpeedMode, BallState, GameSettings, TableThemeId } from '../types/pool';

// Standard 2:1 tournament table logical coordinates (scaled sharply to any Android viewport)
export const TABLE_W = 1000;
export const TABLE_H = 500;
export const RAIL_THICKNESS = 54;
export const BALL_R = 16;
export const HEAD_STRING_X = 250;
export const FOOT_SPOT_X = 740;
export const FOOT_SPOT_Y = 250;
export const MAX_SHOT_SPEED = 1320; // logical px / sec at Normal 100% power
export const MIN_SHOT_SPEED = 95;

export interface BallSpeedConfig {
  id: BallSpeedMode;
  label: string;
  shortLabel: string;
  speedMult: number;
  dragPerFrame: number; // 60Hz rolling deceleration factor
  stopSpeed: number;
  railRestitution: number;
}

export const BALL_SPEED_CONFIGS: Record<BallSpeedMode, BallSpeedConfig> = {
  slow: {
    id: 'slow',
    label: 'Slow',
    shortLabel: '0.75×',
    speedMult: 0.76,
    dragPerFrame: 0.9885,
    stopSpeed: 5.5,
    railRestitution: 0.79,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    shortLabel: '1.0×',
    speedMult: 1.0,
    dragPerFrame: 0.9855,
    stopSpeed: 6.5,
    railRestitution: 0.81,
  },
  fast: {
    id: 'fast',
    label: 'Fast',
    shortLabel: '1.35×',
    speedMult: 1.35,
    dragPerFrame: 0.9875,
    stopSpeed: 7.5,
    railRestitution: 0.83,
  },
  ultra_fast: {
    id: 'ultra_fast',
    label: 'Ultra Fast',
    shortLabel: '1.75×',
    speedMult: 1.75,
    dragPerFrame: 0.9895,
    stopSpeed: 9.0,
    railRestitution: 0.85,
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
  { id: 1, x: TABLE_W / 2, y: -6, radius: 31, isCorner: false },
  { id: 2, x: TABLE_W - 4, y: 4, radius: 33, isCorner: true },
  { id: 3, x: 4, y: TABLE_H - 4, radius: 33, isCorner: true },
  { id: 4, x: TABLE_W / 2, y: TABLE_H + 6, radius: 31, isCorner: false },
  { id: 5, x: TABLE_W - 4, y: TABLE_H - 4, radius: 33, isCorner: true },
];

export interface BallStyle {
  id: number;
  color: string;
  label: string;
  isStripe: boolean;
}

export const BALL_STYLES: Record<number, BallStyle> = {
  0: { id: 0, color: '#F5F5F0', label: '', isStripe: false },
  1: { id: 1, color: '#F5C400', label: '1', isStripe: false },
  2: { id: 2, color: '#1458C4', label: '2', isStripe: false },
  3: { id: 3, color: '#D62828', label: '3', isStripe: false },
  4: { id: 4, color: '#6D28B8', label: '4', isStripe: false },
  5: { id: 5, color: '#F26419', label: '5', isStripe: false },
  6: { id: 6, color: '#0E7C3A', label: '6', isStripe: false },
  7: { id: 7, color: '#7F1D1D', label: '7', isStripe: false },
  8: { id: 8, color: '#141518', label: '8', isStripe: false },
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
  trimGold: string;
  bgOuter: string;
  bgInner: string;
}

export const TABLE_THEMES: Record<TableThemeId, TableThemeConfig> = {
  emerald: {
    id: 'emerald',
    label: 'Classic Green',
    feltBase: '#0E6B38',
    feltCenter: '#188E4A',
    feltEdge: '#073F21',
    cushionColor: '#0A552C',
    railWoodOuter: '#4D2614',
    railWoodInner: '#783C1E',
    trimGold: '#D4A843',
    bgOuter: '#06120C',
    bgInner: '#10241A',
  },
  tour_blue: {
    id: 'tour_blue',
    label: 'Pro Blue',
    feltBase: '#1C5E8A',
    feltCenter: '#2A82B5',
    feltEdge: '#0E3654',
    cushionColor: '#164B6E',
    railWoodOuter: '#5A1B1E',
    railWoodInner: '#82292D',
    trimGold: '#C9B27C',
    bgOuter: '#0A101B',
    bgInner: '#152236',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Midnight Slate',
    feltBase: '#1B2D26',
    feltCenter: '#264237',
    feltEdge: '#0E1915',
    cushionColor: '#13241E',
    railWoodOuter: '#202226',
    railWoodInner: '#34383F',
    trimGold: '#22C55E',
    bgOuter: '#050807',
    bgInner: '#0D1713',
  },
};

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  mode: 'vs_ai',
  aiDifficulty: 'medium',
  tableTheme: 'emerald',
  graphicsQuality: 'balanced',
  ballSpeed: 'normal',
  cuePowerPercent: 100,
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

  const dx = BALL_R * Math.sqrt(3) + 0.4;
  const dy = BALL_R * 2 + 0.4;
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
