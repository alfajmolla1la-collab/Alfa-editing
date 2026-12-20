import { BallState, CueDesign, CueEffectStyle, GraphicsQuality } from '../types/pool';
import { BALL_R, TABLE_H, TABLE_W } from './poolConstants';

export type ResolvedCueEffect = Exclude<CueEffectStyle, 'auto'> | 'none';

interface EffectParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'spark' | 'diamond' | 'confetti';
  rot: number;
  vrot: number;
  gravity: number;
}

interface EffectShockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
  isCue: boolean;
}

interface LightningBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
  seed: number;
}

export const CUE_EFFECT_META: Record<
  CueEffectStyle,
  { label: string; color: string; badgeBg: string; badgeText: string }
> = {
  auto: {
    label: 'Auto',
    color: '#FACC15',
    badgeBg: 'bg-white/10',
    badgeText: 'text-white/85',
  },
  fire: {
    label: 'Fire',
    color: '#F97316',
    badgeBg: 'bg-orange-500/20',
    badgeText: 'text-orange-200',
  },
  lightning: {
    label: 'Lightning',
    color: '#38BDF8',
    badgeBg: 'bg-sky-500/20',
    badgeText: 'text-sky-200',
  },
  golden: {
    label: 'Golden',
    color: '#FBBF24',
    badgeBg: 'bg-amber-500/20',
    badgeText: 'text-amber-200',
  },
  diamond: {
    label: 'Diamond',
    color: '#67E8F9',
    badgeBg: 'bg-cyan-500/20',
    badgeText: 'text-cyan-200',
  },
  neon: {
    label: 'Neon',
    color: '#E879F9',
    badgeBg: 'bg-fuchsia-500/20',
    badgeText: 'text-fuchsia-200',
  },
  rainbow: {
    label: 'Rainbow',
    color: '#A78BFA',
    badgeBg: 'bg-violet-500/20',
    badgeText: 'text-violet-200',
  },
  crown: {
    label: 'Crown',
    color: '#FDE047',
    badgeBg: 'bg-yellow-500/25',
    badgeText: 'text-yellow-100',
  },
};

const EFFECT_PALETTES: Record<Exclude<ResolvedCueEffect, 'none'>, string[]> = {
  fire: ['#FFF7ED', '#FDE047', '#F97316', '#EF4444'],
  lightning: ['#FFFFFF', '#BAE6FD', '#38BDF8', '#6366F1'],
  golden: ['#FFFBEB', '#FDE68A', '#FBBF24', '#D97706'],
  diamond: ['#FFFFFF', '#CFFAFE', '#67E8F9', '#38BDF8'],
  neon: ['#FFFFFF', '#F5D0FE', '#E879F9', '#22D3EE'],
  rainbow: ['#F43F5E', '#F97316', '#FACC15', '#22C55E', '#38BDF8', '#A855F7'],
  crown: ['#FFFFFF', '#FEF08A', '#FACC15', '#F59E0B', '#E879F9'],
};

export function resolveEffectiveCueEffect(
  cue?: CueDesign | null,
  override: CueEffectStyle = 'auto'
): ResolvedCueEffect {
  if (override && override !== 'auto') {
    return override;
  }
  if (!cue) return 'golden';
  if (cue.effectStyle) return cue.effectStyle;
  if (cue.id === 'cue-royal-reign' || cue.tier === 'mythic') return 'crown';
  if (cue.tier === 'classic') return 'none';

  const name = cue.name.toLowerCase();
  if (name.includes('inferno') || name.includes('phoenix') || name.includes('dragonfire') || name.includes('crimson') || name.includes('flame')) {
    return 'fire';
  }
  if (name.includes('volt') || name.includes('tempest') || name.includes('storm') || name.includes('hyperion') || name.includes('thunder')) {
    return 'lightning';
  }
  if (name.includes('frost') || name.includes('glacier') || name.includes('diamond') || name.includes('sapphire') || name.includes('aether') || name.includes('ice')) {
    return 'diamond';
  }
  if (name.includes('aurora') || name.includes('infinity') || name.includes('mirage') || name.includes('nebula') || name.includes('galaxy')) {
    return 'rainbow';
  }
  if (name.includes('sovereign') || name.includes('monarch') || name.includes('supreme') || name.includes('reign') || name.includes('crown')) {
    return 'crown';
  }
  if (name.includes('phantom') || name.includes('spectre') || name.includes('eclipse') || name.includes('celestial') || name.includes('cyber') || name.includes('shadow')) {
    return 'neon';
  }

  if (cue.tier === 'legendary') return 'crown';
  if (cue.tier === 'epic') return 'neon';
  if (cue.tier === 'rare') return 'diamond';
  return 'golden';
}

function getPalette(effect: ResolvedCueEffect): string[] {
  if (effect === 'none') return ['#FFFFFF', '#E2E8F0'];
  return EFFECT_PALETTES[effect] ?? EFFECT_PALETTES.golden;
}

export class PoolEffectsEngine {
  private particles: EffectParticle[] = [];
  private shockwaves: EffectShockwave[] = [];
  private trails: TrailPoint[] = [];
  private bolts: LightningBolt[] = [];
  private trailSpawnAccum = 0;

  // Cue strike forward-thrust follow-through state
  public cueStrikeTimer = 0;
  public cueStrikeDuration = 0.28;
  public cueStrikeStartPullback = 42;
  public cueStrikeAngle = 0;
  public cueStrikeX = 0;
  public cueStrikeY = 0;
  public cueStrikeEffect: ResolvedCueEffect = 'golden';

  // Celebration banner shimmer timer
  public victoryTimer = 0;

  public reset() {
    this.particles = [];
    this.shockwaves = [];
    this.trails = [];
    this.bolts = [];
    this.trailSpawnAccum = 0;
    this.cueStrikeTimer = 0;
    this.victoryTimer = 0;
  }

  public getCueStrikeOffset(power01: number): { active: boolean; pullback: number; flash: number } {
    if (this.cueStrikeTimer <= 0) {
      return { active: false, pullback: 24 + power01 * 135, flash: 0 };
    }
    const p = 1 - Math.max(0, Math.min(1, this.cueStrikeTimer / this.cueStrikeDuration));
    // Fast forward thrust (0..0.28), brief follow-through hold (0.28..0.55), smooth retract (0.55..1)
    let pullback: number;
    let flash = 0;
    if (p < 0.26) {
      const t = p / 0.26;
      const eased = t * t;
      pullback = this.cueStrikeStartPullback + (6 - this.cueStrikeStartPullback) * eased;
      if (t > 0.75) flash = (t - 0.75) / 0.25;
    } else if (p < 0.52) {
      const t = (p - 0.26) / 0.26;
      pullback = 6 - 10 * Math.sin(t * Math.PI);
      flash = Math.max(0, 1 - t * 1.4);
    } else {
      const t = (p - 0.52) / 0.48;
      pullback = 6 + 34 * (1 - Math.pow(1 - t, 2));
      flash = 0;
    }
    return { active: true, pullback, flash };
  }

  public triggerShot(
    x: number,
    y: number,
    angle: number,
    power01: number,
    effect: ResolvedCueEffect,
    quality: GraphicsQuality = 'high',
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || intensity01 <= 0.01) return;

    this.cueStrikeTimer = this.cueStrikeDuration;
    this.cueStrikeAngle = angle;
    this.cueStrikeX = x;
    this.cueStrikeY = y;
    this.cueStrikeStartPullback = 28 + Math.max(0.1, Math.min(1, power01)) * 132;
    this.cueStrikeEffect = effect;

    if (quality === 'fallback') return;

    const palette = getPalette(effect);
    const maxCap = quality === 'high' ? 260 : 120;
    const count = Math.round((8 + power01 * 18) * intensity01 * (quality === 'high' ? 1 : 0.6));

    this.shockwaves.push({
      x,
      y,
      r: BALL_R * 0.45,
      maxR: BALL_R * (2.2 + power01 * 2.4) * (0.7 + intensity01 * 0.45),
      life: 0.34,
      maxLife: 0.34,
      color: palette[Math.min(2, palette.length - 1)],
      lineWidth: 2 + power01 * 2.4,
    });

    for (let i = 0; i < count && this.particles.length < maxCap; i++) {
      const spread = (Math.random() - 0.5) * 1.15;
      const dir = angle + Math.PI + spread;
      const speed = (65 + Math.random() * 190) * (0.55 + power01 * 0.85);
      const isDiamond = effect === 'diamond' || effect === 'crown' || effect === 'golden';
      this.particles.push({
        x: x - Math.cos(angle) * (BALL_R * 0.85),
        y: y - Math.sin(angle) * (BALL_R * 0.85),
        vx: Math.cos(dir) * speed,
        vy: Math.sin(dir) * speed,
        life: 0.28 + Math.random() * 0.32,
        maxLife: 0.6,
        size: 2.2 + Math.random() * (effect === 'fire' ? 4.8 : 3.4),
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: isDiamond && i % 2 === 0 ? 'diamond' : effect === 'fire' ? 'circle' : 'spark',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        gravity: effect === 'fire' ? -35 : 0,
      });
    }

    if (effect === 'lightning' && power01 > 0.25) {
      this.bolts.push({
        x1: x - Math.cos(angle) * 70,
        y1: y - Math.sin(angle) * 70,
        x2: x + Math.cos(angle) * 28,
        y2: y + Math.sin(angle) * 28,
        life: 0.22,
        maxLife: 0.22,
        color: '#7DD3FC',
        seed: Math.random() * 1000,
      });
    }
  }

  public triggerCollision(
    x: number,
    y: number,
    speed: number,
    effect: ResolvedCueEffect,
    quality: GraphicsQuality = 'high',
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || quality === 'fallback' || intensity01 <= 0.01) return;
    if (speed < 95) return;

    const strength = Math.max(0.15, Math.min(1, speed / 780));
    const palette = getPalette(effect);
    const maxCap = quality === 'high' ? 260 : 120;

    if (strength > 0.35 && this.shockwaves.length < 18) {
      this.shockwaves.push({
        x,
        y,
        r: 4,
        maxR: 16 + strength * 30 * intensity01,
        life: 0.26,
        maxLife: 0.26,
        color: palette[Math.min(1, palette.length - 1)],
        lineWidth: 1.6 + strength * 1.8,
      });
    }

    const sparkCount = Math.round((3 + strength * 10) * intensity01 * (quality === 'high' ? 1 : 0.55));
    for (let i = 0; i < sparkCount && this.particles.length < maxCap; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * (140 + strength * 180);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.18 + Math.random() * 0.24,
        maxLife: 0.42,
        size: 1.8 + Math.random() * 2.6,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: effect === 'diamond' || effect === 'golden' ? 'diamond' : 'spark',
        rot: a,
        vrot: (Math.random() - 0.5) * 9,
        gravity: 0,
      });
    }

    if (effect === 'lightning' && strength > 0.48 && this.bolts.length < 6) {
      const a = Math.random() * Math.PI * 2;
      this.bolts.push({
        x1: x - Math.cos(a) * 18,
        y1: y - Math.sin(a) * 18,
        x2: x + Math.cos(a) * 26,
        y2: y + Math.sin(a) * 26,
        life: 0.16,
        maxLife: 0.16,
        color: '#E0F2FE',
        seed: Math.random() * 1000,
      });
    }
  }

  public triggerPocket(
    x: number,
    y: number,
    isEight: boolean,
    effect: ResolvedCueEffect,
    quality: GraphicsQuality = 'high',
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || quality === 'fallback' || intensity01 <= 0.01) return;

    const palette = isEight ? EFFECT_PALETTES.crown : getPalette(effect);
    const maxCap = quality === 'high' ? 260 : 120;
    const count = Math.round((isEight ? 36 : 16) * intensity01 * (quality === 'high' ? 1 : 0.6));

    this.shockwaves.push({
      x,
      y,
      r: BALL_R * 0.6,
      maxR: BALL_R * (isEight ? 5.2 : 3.4),
      life: isEight ? 0.65 : 0.42,
      maxLife: isEight ? 0.65 : 0.42,
      color: isEight ? '#FACC15' : palette[Math.min(2, palette.length - 1)],
      lineWidth: isEight ? 4.2 : 2.8,
    });

    for (let i = 0; i < count && this.particles.length < maxCap; i++) {
      const a = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.3;
      const spd = 65 + Math.random() * (isEight ? 260 : 165);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.4 + Math.random() * (isEight ? 0.65 : 0.35),
        maxLife: isEight ? 1.05 : 0.75,
        size: isEight ? 3.2 + Math.random() * 4.5 : 2.4 + Math.random() * 3.1,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: isEight && i % 2 === 0 ? 'confetti' : 'diamond',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        gravity: isEight ? 140 : 25,
      });
    }
  }

  public triggerVictoryCrown(
    quality: GraphicsQuality = 'high',
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || intensity01 <= 0.01) return;
    this.victoryTimer = 2.6;
    if (quality === 'fallback') return;

    const maxCap = quality === 'high' ? 260 : 120;
    const count = Math.round(70 * intensity01 * (quality === 'high' ? 1 : 0.55));
    const colors = ['#FDE047', '#F59E0B', '#38BDF8', '#E879F9', '#22C55E', '#FFFFFF'];

    for (let i = 0; i < count && this.particles.length < maxCap; i++) {
      const x = TABLE_W * (0.12 + Math.random() * 0.76);
      const y = TABLE_H * (0.1 + Math.random() * 0.25);
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -130 - Math.random() * 140,
        life: 1.4 + Math.random() * 1.1,
        maxLife: 2.5,
        size: 4 + Math.random() * 4.5,
        color: colors[i % colors.length],
        shape: i % 3 === 0 ? 'diamond' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        gravity: 220,
      });
    }
  }

  public step(
    dt: number,
    balls: BallState[],
    effect: ResolvedCueEffect,
    quality: GraphicsQuality = 'high',
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (this.cueStrikeTimer > 0) {
      this.cueStrikeTimer = Math.max(0, this.cueStrikeTimer - dt);
    }
    if (this.victoryTimer > 0) {
      this.victoryTimer = Math.max(0, this.victoryTimer - dt);
    }

    if (!animationsEnabled || quality === 'fallback' || intensity01 <= 0.01) {
      this.particles = [];
      this.shockwaves = [];
      this.trails = [];
      this.bolts = [];
      return;
    }

    // Spawn smooth ball trails for moving balls
    this.trailSpawnAccum += dt;
    if (this.trailSpawnAccum >= (quality === 'high' ? 0.018 : 0.032)) {
      this.trailSpawnAccum = 0;
      const palette = getPalette(effect);
      const maxTrails = quality === 'high' ? 140 : 65;
      for (const b of balls) {
        if (b.pocketed || b.sinking) continue;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd < (b.id === 0 ? 110 : 220)) continue;
        if (this.trails.length >= maxTrails) break;
        const color =
          b.id === 0
            ? effect === 'none'
              ? 'rgba(255,255,255,0.55)'
              : palette[Math.min(2, palette.length - 1)]
            : 'rgba(255,255,255,0.4)';
        this.trails.push({
          x: b.x,
          y: b.y,
          life: 0.24,
          maxLife: 0.24,
          color,
          isCue: b.id === 0,
        });
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.rot += p.vrot * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.r = s.maxR * (0.2 + 0.8 * Math.pow(prog, 0.72));
    }

    for (let i = this.trails.length - 1; i >= 0; i--) {
      const t = this.trails[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.trails.splice(i, 1);
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bolts.splice(i, 1);
      }
    }
  }

  public drawUnderBalls(
    ctx: CanvasRenderingContext2D,
    quality: GraphicsQuality,
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || quality === 'fallback' || intensity01 <= 0.01) return;

    // Moving ball trails
    for (const t of this.trails) {
      const alpha = (t.life / t.maxLife) * (t.isCue ? 0.36 : 0.18) * intensity01;
      const r = BALL_R * (t.isCue ? 0.72 : 0.56) * (t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Expanding impact shockwaves
    for (const s of this.shockwaves) {
      const alpha = (s.life / s.maxLife) * 0.78 * intensity01;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  public drawOverBalls(
    ctx: CanvasRenderingContext2D,
    quality: GraphicsQuality,
    intensity01 = 0.85,
    animationsEnabled = true
  ) {
    if (!animationsEnabled || quality === 'fallback' || intensity01 <= 0.01) return;

    // Lightning crackle arcs
    for (const b of this.bolts) {
      const alpha = (b.life / b.maxLife) * 0.9 * intensity01;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      const segs = 5;
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const j = Math.sin(b.seed + i * 7.3) * 11;
        ctx.lineTo(
          b.x1 + (b.x2 - b.x1) * f - Math.sin(b.seed + i) * j,
          b.y1 + (b.y2 - b.y1) * f + Math.cos(b.seed + i) * j
        );
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Sparks, diamonds, embers & confetti
    for (const p of this.particles) {
      const alpha = (p.life / p.maxLife) * intensity01;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
      } else if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.75, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
      }
      ctx.restore();
    }

    // Soft cue-tip impact flash when striking the cue ball
    const strike = this.getCueStrikeOffset(0);
    if (strike.active && strike.flash > 0.02) {
      const r = BALL_R * (1.2 + strike.flash * 1.3);
      const grad = ctx.createRadialGradient(
        this.cueStrikeX,
        this.cueStrikeY,
        1,
        this.cueStrikeX,
        this.cueStrikeY,
        r
      );
      const pal = getPalette(this.cueStrikeEffect);
      grad.addColorStop(0, `rgba(255,255,255,${(strike.flash * 0.9 * intensity01).toFixed(3)})`);
      grad.addColorStop(0.5, pal[Math.min(1, pal.length - 1)]);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.globalAlpha = strike.flash * intensity01;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(this.cueStrikeX, this.cueStrikeY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  public drawCueAura(
    ctx: CanvasRenderingContext2D,
    pullback: number,
    stickLen: number,
    timeSec: number,
    effect: ResolvedCueEffect,
    intensity01: number,
    quality: GraphicsQuality
  ) {
    if (effect === 'none' || quality === 'fallback' || intensity01 <= 0.01) return;
    const palette = getPalette(effect);
    const sparkleCount = quality === 'high' ? 8 : 4;

    ctx.save();
    // Subtle rainbow / neon energy sheen running along the shaft
    if (effect === 'rainbow' || effect === 'crown' || effect === 'neon') {
      const grad = ctx.createLinearGradient(pullback, 0, pullback + stickLen * 0.85, 0);
      if (effect === 'rainbow') {
        const shift = (timeSec * 0.8) % 1;
        for (let i = 0; i < 6; i++) {
          const stop = ((i / 6) + shift) % 1;
          grad.addColorStop(stop, EFFECT_PALETTES.rainbow[i]);
        }
      } else {
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, palette[2]);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
      }
      ctx.globalAlpha = 0.34 * intensity01;
      ctx.fillStyle = grad;
      ctx.fillRect(pullback + 6, -7, stickLen * 0.88, 14);
    }

    // Orbiting elemental sparkles along the cue stick
    for (let i = 0; i < sparkleCount; i++) {
      const phase = timeSec * (effect === 'fire' ? 4.2 : 2.8) + (i * Math.PI * 2) / sparkleCount;
      const sx = pullback + 24 + ((i + (timeSec * 0.35) % 1) / sparkleCount) * (stickLen - 40);
      const sy = Math.sin(phase * 1.4) * (effect === 'fire' ? 10 : 7.5);
      const alpha = (0.35 + 0.5 * Math.abs(Math.sin(phase))) * intensity01;
      const size = (effect === 'crown' || effect === 'diamond' ? 3.2 : 2.4) * (0.7 + 0.45 * Math.sin(phase));
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      if (effect === 'diamond' || effect === 'crown' || effect === 'golden') {
        ctx.moveTo(sx, sy - size);
        ctx.lineTo(sx + size * 0.75, sy);
        ctx.lineTo(sx, sy + size);
        ctx.lineTo(sx - size * 0.75, sy);
        ctx.closePath();
      } else {
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }
}
