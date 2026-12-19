import { BALL_R, POCKETS, TABLE_H, TABLE_W } from './poolConstants';
import { AiDifficulty, BallState } from '../types/pool';

export interface AiShotPlan {
  angle: number;
  power: number;
  targetBallId: number | null;
}

function isLineClear(
  balls: BallState[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ignoreIds: Set<number>
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1) return true;
  const blockRadius = BALL_R * 2.02;

  for (const b of balls) {
    if (b.pocketed || b.sinking || ignoreIds.has(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / lenSq));
    const px = x1 + dx * t;
    const py = y1 + dy * t;
    if (Math.hypot(b.x - px, b.y - py) < blockRadius) {
      return false;
    }
  }
  return true;
}

export function planAiShot(
  balls: BallState[],
  legalIds: Set<number>,
  difficulty: AiDifficulty,
  isBreakShot: boolean
): AiShotPlan {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) {
    return { angle: 0, power: 0.5, targetBallId: null };
  }

  // Opening break shot
  if (isBreakShot) {
    const jitter = difficulty === 'easy' ? 0.08 : difficulty === 'medium' ? 0.035 : 0.01;
    const angle = (Math.random() - 0.5) * jitter;
    return { angle, power: 0.94, targetBallId: 1 };
  }

  let bestScore = -Infinity;
  let bestAngle = 0;
  let bestPower = 0.65;
  let bestTargetId: number | null = null;

  for (const b of balls) {
    if (!legalIds.has(b.id) || b.pocketed || b.sinking) continue;

    for (const p of POCKETS) {
      // Direction from object ball to pocket
      const pdx = p.x - b.x;
      const pdy = p.y - b.y;
      const distObjToPocket = Math.hypot(pdx, pdy);
      if (distObjToPocket < 5) continue;

      const pnx = pdx / distObjToPocket;
      const pny = pdy / distObjToPocket;

      // Ghost ball position directly behind object ball relative to pocket
      const gx = b.x - pnx * (BALL_R * 2);
      const gy = b.y - pny * (BALL_R * 2);

      // Keep ghost ball within playing boundaries
      if (gx < BALL_R || gx > TABLE_W - BALL_R || gy < BALL_R || gy > TABLE_H - BALL_R) continue;

      const cdx = gx - cue.x;
      const cdy = gy - cue.y;
      const distCueToGhost = Math.hypot(cdx, cdy);
      if (distCueToGhost < 8) continue;

      const cnx = cdx / distCueToGhost;
      const cny = cdy / distCueToGhost;

      // Cut alignment dot product (1 = dead straight, 0 = impossible 90 deg cut)
      const cutDot = cnx * pnx + cny * pny;
      if (cutDot < 0.22) continue;

      // Verify line-of-sight clearance
      const ignoreCue = new Set([0, b.id]);
      if (!isLineClear(balls, cue.x, cue.y, gx, gy, ignoreCue)) continue;
      const ignoreObj = new Set([b.id]);
      if (!isLineClear(balls, b.x, b.y, p.x, p.y, ignoreObj)) continue;

      // Score favors straighter shots, shorter paths, and slightly avoids corner scratch danger
      let score =
        cutDot * 140 -
        distObjToPocket * 0.14 -
        distCueToGhost * 0.08 +
        (p.isCorner ? 12 : 4);

      if (difficulty === 'easy') {
        score += (Math.random() - 0.5) * 45;
      } else if (difficulty === 'medium') {
        score += (Math.random() - 0.5) * 14;
      }

      if (score > bestScore) {
        bestScore = score;
        bestAngle = Math.atan2(cdy, cdx);
        const totalDist = distCueToGhost + distObjToPocket;
        bestPower = Math.max(0.36, Math.min(0.88, totalDist / 920 + (1 - cutDot) * 0.16));
        bestTargetId = b.id;
      }
    }
  }

  // Fallback shot directly toward nearest legal ball if no clean pocket line exists
  if (bestTargetId === null) {
    let nearest: BallState | null = null;
    let nearestDist = Infinity;
    for (const b of balls) {
      if (!legalIds.has(b.id) || b.pocketed || b.sinking) continue;
      const d = Math.hypot(b.x - cue.x, b.y - cue.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = b;
      }
    }
    if (nearest) {
      bestAngle = Math.atan2(nearest.y - cue.y, nearest.x - cue.x);
      bestPower = 0.52;
      bestTargetId = nearest.id;
    }
  }

  // Apply realistic human-like aiming variance based on AI difficulty
  const spreadDeg =
    difficulty === 'easy' ? 5.6 : difficulty === 'medium' ? 1.9 : 0.42;
  const noiseRad = ((Math.random() - 0.5) * 2 * spreadDeg * Math.PI) / 180;
  const powerNoise =
    difficulty === 'easy'
      ? (Math.random() - 0.5) * 0.18
      : difficulty === 'medium'
      ? (Math.random() - 0.5) * 0.08
      : (Math.random() - 0.5) * 0.025;

  return {
    angle: bestAngle + noiseRad,
    power: Math.max(0.28, Math.min(0.95, bestPower + powerNoise)),
    targetBallId: bestTargetId,
  };
}
