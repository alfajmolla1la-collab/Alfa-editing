import {
  BALL_R,
  MAX_SHOT_SPEED,
  MIN_SHOT_SPEED,
  POCKETS,
  TABLE_H,
  TABLE_W,
} from './poolConstants';
import {
  AimPrediction,
  BallState,
  Quaternion,
  ShotRecord,
  SpinOffset,
} from '../types/pool';

export interface PhysicsEvents {
  ballCollisions: number;
  maxBallImpactSpeed: number;
  railHits: number;
  maxRailImpactSpeed: number;
  pocketedThisStep: number[];
}

const SUB_STEPS = 8;
const RESTITUTION_BALL = 0.96;
const RESTITUTION_RAIL = 0.80;
const LINEAR_DRAG = 0.9855; // calibrated 60Hz roll deceleration
const STOP_SPEED = 6.5;

export function rotateQuaternionByDisplacement(
  q: Quaternion,
  dx: number,
  dy: number,
  radius: number
): Quaternion {
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) return q;

  // Axis perpendicular to velocity on table plane: (-dy, dx, 0)
  const ax = -dy / dist;
  const ay = dx / dist;
  const angle = dist / radius;
  const half = angle * 0.5;
  const s = Math.sin(half);
  const c = Math.cos(half);

  // dq * q
  const nw = c * q.w - s * (ax * q.x + ay * q.y);
  const nx = c * q.x + s * (ax * q.w - ay * q.z);
  const ny = c * q.y + s * (ay * q.w + ax * q.z);
  const nz = c * q.z + s * (ax * q.y - ay * q.x);

  const len = Math.hypot(nw, nx, ny, nz) || 1;
  return { w: nw / len, x: nx / len, y: ny / len, z: nz / len };
}

export function isAnyBallMoving(balls: BallState[]): boolean {
  for (const b of balls) {
    if (b.sinking) return true;
    if (!b.pocketed && (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1)) return true;
  }
  return false;
}

export function strikeCueBall(
  balls: BallState[],
  aimAngle: number,
  power01: number,
  spin: SpinOffset
): { appliedSpin: SpinOffset } {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return { appliedSpin: { x: 0, y: 0 } };

  const clampedP = Math.max(0.05, Math.min(1, power01));
  const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * Math.pow(clampedP, 1.32);
  cue.vx = Math.cos(aimAngle) * speed;
  cue.vy = Math.sin(aimAngle) * speed;

  // Return spin scaled by power so draw/follow feels authentic
  return {
    appliedSpin: {
      x: spin.x * clampedP,
      y: spin.y * clampedP,
    },
  };
}

/**
 * Checks if a ball center is inside any pocket drop mouth.
 */
function findPocketCapture(x: number, y: number) {
  for (const p of POCKETS) {
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist < p.radius) return p;
  }
  return null;
}

/**
 * Checks whether (x,y) is near a pocket opening so cushion walls let balls enter pockets cleanly.
 */
function isInPocketOpening(x: number, y: number): boolean {
  // Corner cutouts
  if (x < 40 && y < 40) return true;
  if (x > TABLE_W - 40 && y < 40) return true;
  if (x < 40 && y > TABLE_H - 40) return true;
  if (x > TABLE_W - 40 && y > TABLE_H - 40) return true;
  // Side pocket cutouts
  if (Math.abs(x - TABLE_W / 2) < 28 && (y < 32 || y > TABLE_H - 32)) return true;
  return false;
}

export function stepPhysics(
  balls: BallState[],
  dt: number,
  shotRecord: ShotRecord | null,
  activeSpin: SpinOffset,
  nextPocketOrder: () => number
): PhysicsEvents {
  const events: PhysicsEvents = {
    ballCollisions: 0,
    maxBallImpactSpeed: 0,
    railHits: 0,
    maxRailImpactSpeed: 0,
    pocketedThisStep: [],
  };

  const clampedDt = Math.min(0.034, Math.max(0.001, dt));
  const subDt = clampedDt / SUB_STEPS;

  for (let step = 0; step < SUB_STEPS; step++) {
    // 1. Move & rotate active balls
    for (const b of balls) {
      if (b.pocketed) continue;

      if (b.sinking) {
        b.sinkProgress += subDt * 4.4;
        b.x += (b.sinkPocketX - b.x) * Math.min(1, subDt * 18);
        b.y += (b.sinkPocketY - b.y) * Math.min(1, subDt * 18);
        if (b.sinkProgress >= 1) {
          b.sinkProgress = 1;
          b.sinking = false;
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          if (b.id !== 0) {
            b.pocketOrder = nextPocketOrder();
          }
        }
        continue;
      }

      const prevX = b.x;
      const prevY = b.y;
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.quat = rotateQuaternionByDisplacement(b.quat, b.x - prevX, b.y - prevY, BALL_R);

      // 2. Pocket drop check
      const pocket = findPocketCapture(b.x, b.y);
      if (pocket) {
        b.sinking = true;
        b.sinkProgress = 0;
        b.sinkPocketX = pocket.x;
        b.sinkPocketY = pocket.y;
        events.pocketedThisStep.push(b.id);
        if (shotRecord) {
          if (b.id === 0) shotRecord.scratched = true;
          else if (!shotRecord.pocketedBallIds.includes(b.id)) {
            shotRecord.pocketedBallIds.push(b.id);
          }
        }
        continue;
      }

      // 3. Cushion wall collisions (open at pocket jaws)
      const nearMouth = isInPocketOpening(b.x, b.y);
      if (!nearMouth) {
        let hitRail = false;
        let impact = 0;

        if (b.x < BALL_R) {
          b.x = BALL_R;
          impact = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * RESTITUTION_RAIL;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vy += activeSpin.x * 165 * (b.vx / 400);
            activeSpin.x *= 0.45;
          }
          hitRail = true;
        } else if (b.x > TABLE_W - BALL_R) {
          b.x = TABLE_W - BALL_R;
          impact = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * RESTITUTION_RAIL;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vy -= activeSpin.x * 165 * (Math.abs(b.vx) / 400);
            activeSpin.x *= 0.45;
          }
          hitRail = true;
        }

        if (b.y < BALL_R) {
          b.y = BALL_R;
          impact = Math.max(impact, Math.abs(b.vy));
          b.vy = Math.abs(b.vy) * RESTITUTION_RAIL;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vx -= activeSpin.x * 165 * (b.vy / 400);
            activeSpin.x *= 0.45;
          }
          hitRail = true;
        } else if (b.y > TABLE_H - BALL_R) {
          b.y = TABLE_H - BALL_R;
          impact = Math.max(impact, Math.abs(b.vy));
          b.vy = -Math.abs(b.vy) * RESTITUTION_RAIL;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vx += activeSpin.x * 165 * (Math.abs(b.vy) / 400);
            activeSpin.x *= 0.45;
          }
          hitRail = true;
        }

        if (hitRail) {
          events.railHits += 1;
          events.maxRailImpactSpeed = Math.max(events.maxRailImpactSpeed, impact);
          if (shotRecord && shotRecord.firstContactBallId !== null) {
            shotRecord.hitRailAfterContact = true;
          }
        }
      } else {
        // Gentle rail clamping strictly behind pockets so balls never escape table bounds
        b.x = Math.max(-20, Math.min(TABLE_W + 20, b.x));
        b.y = Math.max(-20, Math.min(TABLE_H + 20, b.y));
      }
    }

    // 4. Ball-to-ball elastic collisions
    const minDist = BALL_R * 2;
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed || a.sinking) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed || b.sinking) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist || distSq < 0.00001) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Separate overlap symmetrically
        const overlap = (minDist - dist) * 0.501;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        // Relative velocity along normal
        const rvx = a.vx - b.vx;
        const rvy = a.vy - b.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal <= 0) continue;

        const impulse = ((1 + RESTITUTION_BALL) * velAlongNormal) * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Apply cue-ball follow (top-spin) / draw (back-spin) once on first impact
        if (shotRecord && (a.id === 0 || b.id === 0)) {
          const cue = a.id === 0 ? a : b;
          const other = a.id === 0 ? b : a;
          const hitNormalX = a.id === 0 ? nx : -nx;
          const hitNormalY = a.id === 0 ? ny : -ny;

          if (shotRecord.firstContactBallId === null) {
            shotRecord.firstContactBallId = other.id;
            if (Math.abs(activeSpin.y) > 0.04) {
              const spinImpulse = activeSpin.y * velAlongNormal * 0.52;
              cue.vx += hitNormalX * spinImpulse;
              cue.vy += hitNormalY * spinImpulse;
              activeSpin.y = 0;
            }
          }
        }

        events.ballCollisions += 1;
        events.maxBallImpactSpeed = Math.max(events.maxBallImpactSpeed, velAlongNormal);
      }
    }
  }

  // 5. Rolling friction applied once per visual frame scaled by dt
  const drag = Math.pow(LINEAR_DRAG, clampedDt * 60);
  for (const b of balls) {
    if (b.pocketed || b.sinking) continue;
    b.vx *= drag;
    b.vy *= drag;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < STOP_SPEED) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  // Bleed off side spin smoothly
  activeSpin.x *= Math.pow(0.992, clampedDt * 60);

  return events;
}

/**
 * Analytic ray-vs-circle aim guide predictor for exact ghost-ball placement
 * and target/cue deflection vectors (matches classic 8 Ball Pool sightline).
 */
export function computeAimPrediction(
  balls: BallState[],
  aimAngle: number,
  legalBallIds: Set<number>
): AimPrediction {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) {
    return {
      hitX: TABLE_W / 2,
      hitY: TABLE_H / 2,
      hitType: 'none',
      targetBallId: null,
      targetDirX: 1,
      targetDirY: 0,
      cueDeflectX: 0,
      cueDeflectY: 0,
      isLegalTarget: true,
    };
  }

  const dx = Math.cos(aimAngle);
  const dy = Math.sin(aimAngle);
  const combinedR = BALL_R * 2;

  // Rail distance
  let minT = Infinity;
  if (dx > 0.0001) minT = Math.min(minT, (TABLE_W - BALL_R - cue.x) / dx);
  if (dx < -0.0001) minT = Math.min(minT, (BALL_R - cue.x) / dx);
  if (dy > 0.0001) minT = Math.min(minT, (TABLE_H - BALL_R - cue.y) / dy);
  if (dy < -0.0001) minT = Math.min(minT, (BALL_R - cue.y) / dy);

  let hitBall: BallState | null = null;
  for (const b of balls) {
    if (b.id === 0 || b.pocketed || b.sinking) continue;
    const fx = cue.x - b.x;
    const fy = cue.y - b.y;
    const proj = fx * dx + fy * dy;
    const disc = proj * proj - (fx * fx + fy * fy - combinedR * combinedR);
    if (disc < 0) continue;
    const sqrtD = Math.sqrt(disc);
    const t = -proj - sqrtD;
    if (t > 0.001 && t < minT) {
      minT = t;
      hitBall = b;
    }
  }

  const hitX = cue.x + dx * minT;
  const hitY = cue.y + dy * minT;

  if (hitBall) {
    const tdx = hitBall.x - hitX;
    const tdy = hitBall.y - hitY;
    const tLen = Math.hypot(tdx, tdy) || 1;
    const tx = tdx / tLen;
    const ty = tdy / tLen;

    // Cue ball deflects along tangent perpendicular to impact normal
    const dot = dx * tx + dy * ty;
    const cx = dx - dot * tx;
    const cy = dy - dot * ty;
    const cLen = Math.hypot(cx, cy);

    return {
      hitX,
      hitY,
      hitType: 'ball',
      targetBallId: hitBall.id,
      targetDirX: tx,
      targetDirY: ty,
      cueDeflectX: cLen > 0.04 ? cx / cLen : 0,
      cueDeflectY: cLen > 0.04 ? cy / cLen : 0,
      isLegalTarget: legalBallIds.has(hitBall.id),
    };
  }

  return {
    hitX,
    hitY,
    hitType: 'rail',
    targetBallId: null,
    targetDirX: 0,
    targetDirY: 0,
    cueDeflectX: 0,
    cueDeflectY: 0,
    isLegalTarget: true,
  };
}

export function isCuePlacementValid(
  balls: BallState[],
  x: number,
  y: number,
  behindHeadString: boolean,
  headStringX: number
): boolean {
  const maxX = behindHeadString ? headStringX - BALL_R : TABLE_W - BALL_R;
  if (x < BALL_R || x > maxX || y < BALL_R || y > TABLE_H - BALL_R) return false;
  const minD = BALL_R * 2 + 1.2;
  for (const b of balls) {
    if (b.id === 0 || b.pocketed || b.sinking) continue;
    if (Math.hypot(x - b.x, y - b.y) < minD) return false;
  }
  return true;
}
