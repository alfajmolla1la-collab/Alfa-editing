import {
  BallGroup,
  BallState,
  GameMode,
  MatchSnapshot,
  ShotRecord,
} from '../types/pool';
import { FOOT_SPOT_X, FOOT_SPOT_Y, HEAD_STRING_X, TABLE_H } from './poolConstants';

export function getRemainingGroupBalls(balls: BallState[], group: BallGroup): BallState[] {
  return balls.filter((b) => {
    if (b.pocketed || b.sinking || b.id === 0 || b.id === 8) return false;
    return group === 'solid' ? b.id <= 7 : b.id >= 9;
  });
}

export function getLegalTargetIds(
  balls: BallState[],
  playerGroup: BallGroup | null,
  tableOpen: boolean,
  mode: GameMode
): Set<number> {
  const ids = new Set<number>();
  if (mode === 'practice') {
    for (const b of balls) {
      if (b.id !== 0 && !b.pocketed && !b.sinking) ids.add(b.id);
    }
    return ids;
  }
  if (tableOpen || !playerGroup) {
    for (const b of balls) {
      if (b.id !== 0 && b.id !== 8 && !b.pocketed && !b.sinking) ids.add(b.id);
    }
    return ids;
  }
  const rem = getRemainingGroupBalls(balls, playerGroup);
  if (rem.length > 0) {
    for (const b of rem) ids.add(b.id);
  } else {
    ids.add(8);
  }
  return ids;
}

export function respotBallSafely(balls: BallState[], ballId: number, preferHeadString: boolean): void {
  const ball = balls.find((b) => b.id === ballId);
  if (!ball) return;
  ball.pocketed = false;
  ball.sinking = false;
  ball.sinkProgress = 0;
  ball.vx = 0;
  ball.vy = 0;

  const baseX = preferHeadString ? HEAD_STRING_X - 16 : FOOT_SPOT_X;
  const baseY = preferHeadString ? TABLE_H / 2 : FOOT_SPOT_Y;

  for (let r = 0; r < 140; r += 8) {
    const steps = r === 0 ? 1 : 12;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      const tx = Math.max(24, Math.min(976, baseX + Math.cos(ang) * r));
      const ty = Math.max(24, Math.min(476, baseY + Math.sin(ang) * r));
      const clear = balls.every(
        (other) => other.id === ballId || other.pocketed || other.sinking || Math.hypot(other.x - tx, other.y - ty) > 34
      );
      if (clear) {
        ball.x = tx;
        ball.y = ty;
        return;
      }
    }
  }
  ball.x = baseX;
  ball.y = baseY;
}

/**
 * Resolves official 8 Ball Pool rules after all balls come to rest following a shot.
 */
export function resolveTurnAfterShot(
  prev: MatchSnapshot,
  shot: ShotRecord,
  mode: GameMode
): MatchSnapshot {
  const next: MatchSnapshot = {
    ...prev,
    players: [{ ...prev.players[0] }, { ...prev.players[1] }],
    pocketedCount: [prev.pocketedCount[0], prev.pocketedCount[1]],
    shotsTaken: prev.shotsTaken + 1,
    turnCount: prev.turnCount + 1,
    ballInHand: false,
    ballInHandBehindLine: false,
  };

  const shooterIdx = shot.shooter;
  const otherIdx: 0 | 1 = shooterIdx === 0 ? 1 : 0;
  const shooter = next.players[shooterIdx];
  const other = next.players[otherIdx];
  const pocketedNonCue = shot.pocketedBallIds.filter((id) => id !== 0);
  const pocketedEight = pocketedNonCue.includes(8);
  const pocketedObjectBalls = pocketedNonCue.filter((id) => id !== 8);

  // Practice mode: free endless shooting with automatic cue-ball recovery
  if (mode === 'practice') {
    if (shot.scratched) {
      respotBallSafely(next.balls, 0, true);
      next.ballInHand = true;
      next.bannerMessage = 'Scratch — Place cue ball anywhere';
      next.bannerTone = 'foul';
    } else if (pocketedNonCue.length > 0) {
      next.pocketedCount[0] += pocketedNonCue.length;
      next.bannerMessage = `Nice shot! +${pocketedNonCue.length} ball${pocketedNonCue.length > 1 ? 's' : ''}`;
      next.bannerTone = 'good';
      if (pocketedEight) {
        const remaining = next.balls.filter((b) => b.id !== 0 && b.id !== 8 && !b.pocketed);
        if (remaining.length === 0) {
          next.gameOver = {
            winner: 0,
            winnerName: shooter.name,
            reason: 'Table cleared in Practice Mode!',
            shotsTaken: next.shotsTaken,
            foulsCommitted: next.foulsCommitted,
            ballsPocketedByP1: next.pocketedCount[0],
            ballsPocketedByP2: 0,
            coinsDelta: 500,
            trophiesDelta: 0,
            xpEarned: 60,
            ringEarnedName: null,
            chestEarned: false,
          };
        } else {
          respotBallSafely(next.balls, 8, false);
        }
      }
    } else {
      next.bannerMessage = 'Free Practice · Drag to aim';
      next.bannerTone = 'info';
    }
    next.isBreakShot = false;
    return next;
  }

  // Track pocketed count per player for match stats
  next.pocketedCount[shooterIdx] += pocketedObjectBalls.length;

  // Handle 8-ball sunk
  if (pocketedEight) {
    if (prev.isBreakShot) {
      // Official casual rule: re-spot 8-ball if sunk on break (no foul)
      respotBallSafely(next.balls, 8, false);
      if (shot.scratched) {
        respotBallSafely(next.balls, 0, true);
        next.currentPlayer = otherIdx;
        next.ballInHand = true;
        next.ballInHandBehindLine = true;
        next.bannerMessage = '8-Ball re-spotted · Break foul (Ball in Hand)';
        next.bannerTone = 'foul';
        next.foulsCommitted += 1;
      } else {
        next.bannerMessage = '8-Ball re-spotted on break!';
        next.bannerTone = 'info';
      }
      next.isBreakShot = false;
      return next;
    }

    const shooterClearedGroup =
      !prev.tableOpen &&
      shooter.group !== null &&
      getRemainingGroupBalls(next.balls, shooter.group).length === 0;

    if (shooterClearedGroup && !shot.scratched) {
      next.gameOver = {
        winner: shooterIdx,
        winnerName: shooter.name,
        reason: `${shooter.name} legally pocketed the 8-Ball!`,
        shotsTaken: next.shotsTaken,
        foulsCommitted: next.foulsCommitted,
        ballsPocketedByP1: next.pocketedCount[0],
        ballsPocketedByP2: next.pocketedCount[1],
        coinsDelta: 0,
        trophiesDelta: 0,
        xpEarned: 0,
        ringEarnedName: null,
        chestEarned: false,
      };
      next.bannerMessage = `${shooter.name} wins!`;
      next.bannerTone = 'good';
    } else {
      const reason = shot.scratched
        ? `${shooter.name} scratched while pocketing the 8-Ball.`
        : `${shooter.name} pocketed the 8-Ball too early!`;
      next.gameOver = {
        winner: otherIdx,
        winnerName: other.name,
        reason,
        shotsTaken: next.shotsTaken,
        foulsCommitted: next.foulsCommitted + 1,
        ballsPocketedByP1: next.pocketedCount[0],
        ballsPocketedByP2: next.pocketedCount[1],
        coinsDelta: 0,
        trophiesDelta: 0,
        xpEarned: 0,
        ringEarnedName: null,
        chestEarned: false,
      };
      next.bannerMessage = `${other.name} wins!`;
      next.bannerTone = 'foul';
    }
    return next;
  }

  // Evaluate fouls
  let foulReason: string | null = null;
  if (shot.scratched) {
    foulReason = 'Scratch! Cue ball pocketed';
    respotBallSafely(next.balls, 0, true);
  } else if (shot.firstContactBallId === null) {
    foulReason = 'Foul! Cue ball missed all balls';
  } else if (!prev.isBreakShot && !prev.tableOpen && shooter.group) {
    const mustShootEight = getRemainingGroupBalls(prev.balls, shooter.group).length === 0;
    const hitId = shot.firstContactBallId;
    if (mustShootEight) {
      if (hitId !== 8) foulReason = 'Foul! Must hit the 8-Ball first';
    } else {
      const isOwn = shooter.group === 'solid' ? hitId >= 1 && hitId <= 7 : hitId >= 9 && hitId <= 15;
      if (!isOwn) foulReason = 'Foul! Wrong ball hit first';
    }
  } else if (!prev.isBreakShot && prev.tableOpen && shot.firstContactBallId === 8) {
    foulReason = 'Foul! Cannot hit 8-Ball on open table';
  }

  // Assign groups on open table if non-break shot legally pocketed balls
  let shooterKeepsTurn = false;
  if (!foulReason && pocketedObjectBalls.length > 0) {
    if (!prev.isBreakShot && prev.tableOpen) {
      const firstId = pocketedObjectBalls[0];
      const assigned: BallGroup = firstId <= 7 ? 'solid' : 'stripe';
      shooter.group = assigned;
      other.group = assigned === 'solid' ? 'stripe' : 'solid';
      next.tableOpen = false;
      shooterKeepsTurn = true;
      next.bannerMessage = `${shooter.name} takes ${assigned === 'solid' ? 'Solids (1–7)' : 'Stripes (9–15)'}!`;
      next.bannerTone = 'good';
    } else if (prev.isBreakShot) {
      shooterKeepsTurn = true;
      next.bannerMessage = `${shooter.name} pocketed on the break! Shoot again`;
      next.bannerTone = 'good';
    } else if (shooter.group) {
      const pocketedOwn = pocketedObjectBalls.some((id) =>
        shooter.group === 'solid' ? id <= 7 : id >= 9
      );
      shooterKeepsTurn = pocketedOwn;
      next.bannerMessage = pocketedOwn
        ? `${shooter.name} sunk a ball — Shoot again!`
        : `${other.name}'s turn`;
      next.bannerTone = pocketedOwn ? 'good' : 'info';
    }
  }

  if (foulReason) {
    next.foulsCommitted += 1;
    next.currentPlayer = otherIdx;
    next.ballInHand = true;
    next.ballInHandBehindLine = prev.isBreakShot;
    next.bannerMessage = `${foulReason} · ${other.name} has Ball in Hand`;
    next.bannerTone = 'foul';
  } else if (!shooterKeepsTurn) {
    next.currentPlayer = otherIdx;
    next.bannerMessage = `${other.name}'s turn`;
    next.bannerTone = 'info';
  }

  next.isBreakShot = false;
  return next;
}
