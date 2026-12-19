import {
  BALL_R,
  BALL_SPEED_CONFIGS,
  MAX_SHOT_SPEED,
  MIN_SHOT_SPEED,
  POCKETS,
  TABLE_H,
  TABLE_W,
} from './poolConstants';
import {
  AimPrediction,
  BallSpeedMode,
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

const RESTITUTION_BALL = 0.962;

export function rotateQuaternionByDisplacement(
  q: Quaternion,
  dx: number,
  dy: number,
  radius: number
): Quaternion {
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) return q;

  const ax = -dy / dist;
  const ay = dx / dist;
  const angle = dist / radius;
  const half = angle * 0.5;
  const s = Math.sin(half);
  const c = Math.cos(half);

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

export interface StrikeOptions {
  speedMode?: BallSpeedMode;
  cueForceMult?: number;
  cuePowerPercent?: number; // 1..100
  cueSpinMult?: number;
}

export function strikeCueBall(
  balls: BallState[],
  aimAngle: number,
  power01: number,
  spin: SpinOffset,
  opts: StrikeOptions = {}
): { appliedSpin: SpinOffset; launchSpeed: number } {
  const cue = balls.find((b) => b.id === 0);
  if (!cue || cue.pocketed) return { appliedSpin: { x: 0, y: 0 }, launchSpeed: 0 };

  const speedCfg = BALL_SPEED_CONFIGS[opts.speedMode ?? 'normal'];
  const forceMult = Math.max(0.65, Math.min(1.5, opts.cueForceMult ?? 1));
  const powerCap = Math.max(0.01, Math.min(1, (opts.cuePowerPercent ?? 100) / 100));
  const spinMult = Math.max(0.6, Math.min(1.6, opts.cueSpinMult ?? 1));

  const clampedP = Math.max(0.04, Math.min(1, power01));
  const effectivePower = clampedP * powerCap;
  const baseSpeed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * Math.pow(effectivePower, 1.24);
  const launchSpeed = Math.min(3400, baseSpeed * forceMult * speedCfg.speedMult);

  cue.vx = Math.cos(aimAngle) * launchSpeed;
  cue.vy = Math.sin(aimAngle) * launchSpeed;

  return {
    appliedSpin: {
      x: spin.x * clampedP * spinMult,
      y: spin.y * clampedP * spinMult,
    },
    launchSpeed,
  };
}

function findPocketCapture(x: number, y: number) {
  for (const p of POCKETS) {
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist < p.radius) return p;
  }
  return null;
}

function findNearestPocket(x: number, y: number) {
  let best = POCKETS[0];
  let bestD = Infinity;
  for (const p of POCKETS) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function isInPocketOpening(x: number, y: number): boolean {
  if (x < 40 && y < 40) return true;
  if (x > TABLE_W - 40 && y < 40) return true;
  if (x < 40 && y > TABLE_H - 40) return true;
  if (x > TABLE_W - 40 && y > TABLE_H - 40) return true;
  if (Math.abs(x - TABLE_W / 2) < 28 && (y < 32 || y > TABLE_H - 32)) return true;
  return false;
}

export function stepPhysics(
  balls: BallState[],
  dt: number,
  shotRecord: ShotRecord | null,
  activeSpin: SpinOffset,
  nextPocketOrder: () => number,
  speedMode: BallSpeedMode = 'normal'
): PhysicsEvents {
  const events: PhysicsEvents = {
    ballCollisions: 0,
    maxBallImpactSpeed: 0,
    railHits: 0,
    maxRailImpactSpeed: 0,
    pocketedThisStep: [],
  };

  const speedCfg = BALL_SPEED_CONFIGS[speedMode];
  const clampedDt = Math.min(0.034, Math.max(0.001, dt));

  // Adaptive sub-stepping prevents tunneling at Ultra Fast speed + Legendary cue force
  let maxSpeed = 0;
  for (const b of balls) {
    if (b.pocketed || b.sinking) continue;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > maxSpeed) maxSpeed = sp;
  }
  const maxStepTravel = (maxSpeed * clampedDt) / (BALL_R * 0.45);
  const subSteps = Math.max(8, Math.min(22, Math.ceil(maxStepTravel)));
  const subDt = clampedDt / subSteps;

  for (let step = 0; step < subSteps; step++) {
    // 1. Move & rotate active balls
    for (const b of balls) {
      if (b.pocketed) continue;

      if (b.sinking) {
        b.sinkProgress += subDt * (4.2 + speedCfg.speedMult * 0.6);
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
        const railRest = speedCfg.railRestitution;

        if (b.x < BALL_R) {
          b.x = BALL_R;
          impact = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * railRest;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vy += activeSpin.x * 180 * (b.vx / 400);
            activeSpin.x *= 0.48;
          }
          hitRail = true;
        } else if (b.x > TABLE_W - BALL_R) {
          b.x = TABLE_W - BALL_R;
          impact = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * railRest;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vy -= activeSpin.x * 180 * (Math.abs(b.vx) / 400);
            activeSpin.x *= 0.48;
          }
          hitRail = true;
        }

        if (b.y < BALL_R) {
          b.y = BALL_R;
          impact = Math.max(impact, Math.abs(b.vy));
          b.vy = Math.abs(b.vy) * railRest;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vx -= activeSpin.x * 180 * (b.vy / 400);
            activeSpin.x *= 0.48;
          }
          hitRail = true;
        } else if (b.y > TABLE_H - BALL_R) {
          b.y = TABLE_H - BALL_R;
          impact = Math.max(impact, Math.abs(b.vy));
          b.vy = -Math.abs(b.vy) * railRest;
          if (b.id === 0 && Math.abs(activeSpin.x) > 0.05) {
            b.vx += activeSpin.x * 180 * (Math.abs(b.vy) / 400);
            activeSpin.x *= 0.48;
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
        // Inside pocket mouth throat: cleanly drop if reaching outer wall edge instead of trapping
        if (b.x <= 4 || b.x >= TABLE_W - 4 || b.y <= 4 || b.y >= TABLE_H - 4) {
          const nearest = findNearestPocket(b.x, b.y);
          b.sinking = true;
          b.sinkProgress = 0;
          b.sinkPocketX = nearest.x;
          b.sinkPocketY = nearest.y;
          events.pocketedThisStep.push(b.id);
          if (shotRecord) {
            if (b.id === 0) shotRecord.scratched = true;
            else if (!shotRecord.pocketedBallIds.includes(b.id)) {
              shotRecord.pocketedBallIds.push(b.id);
            }
          }
          continue;
        }
        b.x = Math.max(-8, Math.min(TABLE_W + 8, b.x));
        b.y = Math.max(-8, Math.min(TABLE_H + 8, b.y));
      }
    }

    // 4. Ball-to-ball elastic collisions (equal mass momentum conservation)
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

        const overlap = (minDist - dist) * 0.501;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const rvx = a.vx - b.vx;
        const rvy = a.vy - b.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal <= 0) continue;

        const impulse = (1 + RESTITUTION_BALL) * velAlongNormal * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Cue-ball follow (top-spin) / draw (back-spin) once on first contact
        if (shotRecord && (a.id === 0 || b.id === 0)) {
          const cue = a.id === 0 ? a : b;
          const other = a.id === 0 ? b : a;
          const hitNormalX = a.id === 0 ? nx : -nx;
          const hitNormalY = a.id === 0 ? ny : -ny;

          if (shotRecord.firstContactBallId === null) {
            shotRecord.firstContactBallId = other.id;
            if (Math.abs(activeSpin.y) > 0.04) {
              const spinImpulse = activeSpin.y * velAlongNormal * 0.58;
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

  // 5. Rolling friction scaled cleanly to visual dt and chosen ball speed mode
  const drag = Math.pow(speedCfg.dragPerFrame, clampedDt * 60);
  for (const b of balls) {
    if (b.pocketed || b.sinking) continue;
    b.vx *= drag;
    b.vy *= drag;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < speedCfg.stopSpeed) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  activeSpin.x *= Math.pow(0.992, clampedDt * 60);

  return events;
}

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
