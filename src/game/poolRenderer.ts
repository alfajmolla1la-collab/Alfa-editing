import {
  BALL_R,
  BALL_STYLES,
  FOOT_SPOT_X,
  FOOT_SPOT_Y,
  HEAD_STRING_X,
  POCKETS,
  RAIL_THICKNESS,
  TABLE_H,
  TABLE_THEMES,
  TABLE_W,
} from './poolConstants';
import {
  AimPrediction,
  BallState,
  CueDesign,
  GraphicsQuality,
  Quaternion,
  SpinOffset,
  TableThemeId,
} from '../types/pool';

export interface RenderOptions {
  balls: BallState[];
  themeId: TableThemeId;
  quality: GraphicsQuality;
  aimAngle: number;
  power01: number;
  spin: SpinOffset;
  showCue: boolean;
  showAimGuide: boolean;
  prediction: AimPrediction | null;
  ballInHand: boolean;
  ballInHandBehindLine: boolean;
  ballInHandValid: boolean;
  aiAnimating: boolean;
  cueDesign?: CueDesign;
  aimLengthMult?: number;
}

const LOGICAL_TOTAL_W = TABLE_W + RAIL_THICKNESS * 2;
const LOGICAL_TOTAL_H = TABLE_H + RAIL_THICKNESS * 2;

function rotateVecByQuat(vx: number, vy: number, vz: number, q: Quaternion) {
  // v' = q * v * q^-1
  const ix = q.w * vx + q.y * vz - q.z * vy;
  const iy = q.w * vy + q.z * vx - q.x * vz;
  const iz = q.w * vz + q.x * vy - q.y * vx;
  const iw = -q.x * vx - q.y * vy - q.z * vz;

  return {
    x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
    y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
    z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
  };
}

export class PoolTableRenderer {
  private tableCacheCanvas: HTMLCanvasElement | null = null;
  private cachedTheme: TableThemeId | null = null;
  private cachedQuality: GraphicsQuality | null = null;

  public getLogicalBounds() {
    return {
      totalW: LOGICAL_TOTAL_W,
      totalH: LOGICAL_TOTAL_H,
      rail: RAIL_THICKNESS,
      tableW: TABLE_W,
      tableH: TABLE_H,
    };
  }

  private ensureTableCache(themeId: TableThemeId, quality: GraphicsQuality): HTMLCanvasElement {
    if (
      this.tableCacheCanvas &&
      this.cachedTheme === themeId &&
      this.cachedQuality === quality
    ) {
      return this.tableCacheCanvas;
    }

    const canvas = document.createElement('canvas');
    canvas.width = LOGICAL_TOTAL_W;
    canvas.height = LOGICAL_TOTAL_H;
    const ctx = canvas.getContext('2d')!;
    const theme = TABLE_THEMES[themeId];
    const R = RAIL_THICKNESS;

    ctx.clearRect(0, 0, LOGICAL_TOTAL_W, LOGICAL_TOTAL_H);

    // Outer table frame drop shadow (skip in fallback)
    if (quality !== 'fallback') {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      this.roundRect(ctx, 8, 8, LOGICAL_TOTAL_W - 16, LOGICAL_TOTAL_H - 16, 36);
      ctx.fillStyle = '#09090b';
      ctx.fill();
      ctx.restore();
    }

    // Outer hardwood rail body
    const woodGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_TOTAL_H);
    woodGrad.addColorStop(0, theme.railWoodInner);
    woodGrad.addColorStop(0.5, theme.railWoodOuter);
    woodGrad.addColorStop(1, theme.railWoodInner);
    this.roundRect(ctx, 6, 6, LOGICAL_TOTAL_W - 12, LOGICAL_TOTAL_H - 12, 34);
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // Inner beveled wood highlight
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    this.roundRect(ctx, 10, 10, LOGICAL_TOTAL_W - 20, LOGICAL_TOTAL_H - 20, 31);
    ctx.stroke();

    // Gold/brass corner & side rail trim plates
    ctx.fillStyle = theme.trimGold;
    const cornerSize = 54;
    const corners = [
      [6, 6],
      [LOGICAL_TOTAL_W - 6 - cornerSize, 6],
      [6, LOGICAL_TOTAL_H - 6 - cornerSize],
      [LOGICAL_TOTAL_W - 6 - cornerSize, LOGICAL_TOTAL_H - 6 - cornerSize],
    ];
    for (const [cx, cy] of corners) {
      this.roundRect(ctx, cx, cy, cornerSize, cornerSize, 18);
      ctx.fill();
    }
    // Side brass plates
    this.roundRect(ctx, LOGICAL_TOTAL_W / 2 - 42, 6, 84, 24, 6);
    ctx.fill();
    this.roundRect(ctx, LOGICAL_TOTAL_W / 2 - 42, LOGICAL_TOTAL_H - 30, 84, 24, 6);
    ctx.fill();

    // Subtle decorative rail border
    this.roundRect(ctx, 18, 18, LOGICAL_TOTAL_W - 36, LOGICAL_TOTAL_H - 36, 24);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Felt playing bed + rubber cushion bevel
    ctx.save();
    ctx.translate(R, R);

    // Cushion lip
    this.roundRect(ctx, -12, -12, TABLE_W + 24, TABLE_H + 24, 10);
    ctx.fillStyle = theme.cushionColor;
    ctx.fill();

    // Main felt surface
    if (quality === 'fallback') {
      ctx.fillStyle = theme.feltBase;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
    } else {
      const feltGrad = ctx.createRadialGradient(
        TABLE_W * 0.5,
        TABLE_H * 0.5,
        40,
        TABLE_W * 0.5,
        TABLE_H * 0.5,
        TABLE_W * 0.65
      );
      feltGrad.addColorStop(0, theme.feltCenter);
      feltGrad.addColorStop(0.58, theme.feltBase);
      feltGrad.addColorStop(1, theme.feltEdge);
      ctx.fillStyle = feltGrad;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);

      // High quality subtle woven felt grain
      if (quality === 'high') {
        ctx.fillStyle = 'rgba(255,255,255,0.018)';
        for (let i = 0; i < 1600; i++) {
          const gx = (i * 97) % TABLE_W;
          const gy = (i * 53 + Math.floor(i / 10) * 7) % TABLE_H;
          ctx.fillRect(gx, gy, 2, 1);
        }
      }

      // Cushion overhang inner shadow for authentic 3D depth
      const topS = ctx.createLinearGradient(0, 0, 0, 18);
      topS.addColorStop(0, 'rgba(0,0,0,0.42)');
      topS.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topS;
      ctx.fillRect(0, 0, TABLE_W, 18);

      const botS = ctx.createLinearGradient(0, TABLE_H - 18, 0, TABLE_H);
      botS.addColorStop(0, 'rgba(0,0,0,0)');
      botS.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = botS;
      ctx.fillRect(0, TABLE_H - 18, TABLE_W, 18);

      const leftS = ctx.createLinearGradient(0, 0, 18, 0);
      leftS.addColorStop(0, 'rgba(0,0,0,0.36)');
      leftS.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leftS;
      ctx.fillRect(0, 0, 18, TABLE_H);

      const rightS = ctx.createLinearGradient(TABLE_W - 18, 0, TABLE_W, 0);
      rightS.addColorStop(0, 'rgba(0,0,0,0)');
      rightS.addColorStop(1, 'rgba(0,0,0,0.36)');
      ctx.fillStyle = rightS;
      ctx.fillRect(TABLE_W - 18, 0, 18, TABLE_H);
    }

    // Head string (break line) & foot spot
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(HEAD_STRING_X, 0);
    ctx.lineTo(HEAD_STRING_X, TABLE_H);
    ctx.stroke();

    // Baulk / Break spot
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.beginPath();
    ctx.arc(HEAD_STRING_X, TABLE_H / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Foot spot
    ctx.beginPath();
    ctx.arc(FOOT_SPOT_X, FOOT_SPOT_Y, 5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle table center diamond emblem
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TABLE_W / 2, TABLE_H / 2, 44, 0, Math.PI * 2);
    ctx.stroke();

    // Pockets (dark leather wells + inner rim shadow)
    for (const p of POCKETS) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 3, 0, Math.PI * 2);
      ctx.fillStyle = '#070709';
      ctx.fill();

      if (quality !== 'fallback') {
        const pg = ctx.createRadialGradient(p.x, p.y, p.radius * 0.25, p.x, p.y, p.radius + 3);
        pg.addColorStop(0, '#000000');
        pg.addColorStop(0.75, '#09090b');
        pg.addColorStop(1, '#2a221d');
        ctx.fillStyle = pg;
        ctx.fill();
      }
    }

    ctx.restore();

    // Pearl diamond aiming sights along hardwood rails
    ctx.fillStyle = '#EFE9D2';
    const sightOffsetsX = [1, 2, 3, 5, 6, 7];
    for (const idx of sightOffsetsX) {
      const sx = R + (TABLE_W / 8) * idx;
      this.drawDiamond(ctx, sx, R * 0.42, 4.2);
      this.drawDiamond(ctx, sx, LOGICAL_TOTAL_H - R * 0.42, 4.2);
    }
    const sightOffsetsY = [1, 2, 3];
    for (const idx of sightOffsetsY) {
      const sy = R + (TABLE_H / 4) * idx;
      this.drawDiamond(ctx, R * 0.42, sy, 4.2);
      this.drawDiamond(ctx, LOGICAL_TOTAL_W - R * 0.42, sy, 4.2);
    }

    this.tableCacheCanvas = canvas;
    this.cachedTheme = themeId;
    this.cachedQuality = quality;
    return canvas;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewportW: number,
    viewportH: number,
    opts: RenderOptions
  ) {
    const theme = TABLE_THEMES[opts.themeId];
    const cache = this.ensureTableCache(opts.themeId, opts.quality);

    // Clear lounge backdrop
    if (opts.quality === 'fallback') {
      ctx.fillStyle = theme.bgOuter;
      ctx.fillRect(0, 0, viewportW, viewportH);
    } else {
      const bg = ctx.createRadialGradient(
        viewportW * 0.5,
        viewportH * 0.45,
        viewportH * 0.1,
        viewportW * 0.5,
        viewportH * 0.5,
        Math.max(viewportW, viewportH) * 0.72
      );
      bg.addColorStop(0, theme.bgInner);
      bg.addColorStop(1, theme.bgOuter);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, viewportW, viewportH);
    }

    // Fit table cleanly inside viewport preserving 2:1 aspect ratio
    const padX = Math.max(8, viewportW * 0.02);
    const padY = Math.max(8, viewportH * 0.02);
    const scale = Math.min(
      (viewportW - padX * 2) / LOGICAL_TOTAL_W,
      (viewportH - padY * 2) / LOGICAL_TOTAL_H
    );
    const drawW = LOGICAL_TOTAL_W * scale;
    const drawH = LOGICAL_TOTAL_H * scale;
    const offsetX = (viewportW - drawW) / 2;
    const offsetY = (viewportH - drawH) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 1. Draw cached table surface
    ctx.drawImage(cache, 0, 0);

    // Enter playing surface coordinate space
    ctx.save();
    ctx.translate(RAIL_THICKNESS, RAIL_THICKNESS);

    // Ball-in-hand behind head string guide zone
    if (opts.ballInHand && opts.ballInHandBehindLine) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
      ctx.fillRect(0, 0, HEAD_STRING_X, TABLE_H);
    }

    // 2. Aiming Guide Line + Ghost Ball (matches user screenshots!)
    const cue = opts.balls.find((b) => b.id === 0);
    if (opts.showCue && opts.showAimGuide && cue && !cue.pocketed && !cue.sinking && opts.prediction) {
      this.drawAimGuide(ctx, cue, opts.prediction, opts.quality, opts.aimLengthMult ?? 1);
    }

    // 3. Draw Ball Shadows
    if (opts.quality !== 'fallback') {
      for (const b of opts.balls) {
        if (b.pocketed) continue;
        const shrink = b.sinking ? Math.max(0.2, 1 - b.sinkProgress * 0.75) : 1;
        const offX = (b.x - TABLE_W / 2) * 0.012 + 3;
        const offY = (b.y - TABLE_H / 2) * 0.012 + 4;
        ctx.fillStyle = `rgba(0,0,0,${b.sinking ? 0.25 : 0.42})`;
        ctx.beginPath();
        ctx.arc(b.x + offX, b.y + offY, BALL_R * shrink * 1.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Draw 3D-Shaded Rotating Pool Balls (1–15 + Cue Ball)
    for (const b of opts.balls) {
      if (b.pocketed) continue;
      this.drawBall3D(ctx, b, opts.quality, opts.spin, opts.showCue);
    }

    // 5. Ball-in-hand drag ring highlight
    if (opts.ballInHand && cue && !cue.pocketed) {
      ctx.save();
      ctx.strokeStyle = opts.ballInHandValid ? '#22C55E' : '#EF4444';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(cue.x, cue.y, BALL_R + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Draw Cue Stick with realistic taper, custom cue design & power pullback
    if (opts.showCue && cue && !cue.pocketed && !cue.sinking) {
      this.drawCueStick(ctx, cue, opts.aimAngle, opts.power01, opts.quality, opts.aiAnimating, opts.cueDesign);
    }

    ctx.restore();
    ctx.restore();

    return { offsetX, offsetY, scale };
  }

  private drawAimGuide(
    ctx: CanvasRenderingContext2D,
    cue: BallState,
    pred: AimPrediction,
    quality: GraphicsQuality,
    aimLengthMult: number
  ) {
    ctx.save();
    const isIllegal = pred.hitType === 'ball' && !pred.isLegalTarget;

    // Primary white cue sightline
    ctx.strokeStyle = isIllegal ? 'rgba(239,68,68,0.8)' : 'rgba(255,255,255,0.88)';
    ctx.lineWidth = quality === 'fallback' ? 2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(cue.x, cue.y);
    ctx.lineTo(pred.hitX, pred.hitY);
    ctx.stroke();

    // Ghost ball impact circle
    ctx.beginPath();
    ctx.arc(pred.hitX, pred.hitY, BALL_R, 0, Math.PI * 2);
    ctx.strokeStyle = isIllegal ? 'rgba(239,68,68,0.9)' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (isIllegal) {
      // Cross mark over forbidden target ball
      ctx.beginPath();
      ctx.moveTo(pred.hitX - 8, pred.hitY - 8);
      ctx.lineTo(pred.hitX + 8, pred.hitY + 8);
      ctx.moveTo(pred.hitX + 8, pred.hitY - 8);
      ctx.lineTo(pred.hitX - 8, pred.hitY + 8);
      ctx.stroke();
    } else if (pred.hitType === 'ball') {
      const targetLen = 105 * Math.max(0.6, Math.min(1.85, aimLengthMult));
      // Target ball direction guide line (scaled by equipped cue Aim stat!)
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(pred.hitX, pred.hitY);
      ctx.lineTo(pred.hitX + pred.targetDirX * targetLen, pred.hitY + pred.targetDirY * targetLen);
      ctx.stroke();

      // Cue ball tangent deflection line
      if (Math.hypot(pred.cueDeflectX, pred.cueDeflectY) > 0.2) {
        const cueLen = 52 * Math.max(0.6, Math.min(1.6, aimLengthMult));
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pred.hitX, pred.hitY);
        ctx.lineTo(pred.hitX + pred.cueDeflectX * cueLen, pred.hitY + pred.cueDeflectY * cueLen);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.restore();
  }

  private drawBall3D(
    ctx: CanvasRenderingContext2D,
    b: BallState,
    quality: GraphicsQuality,
    spin: SpinOffset,
    showCueSpinDot: boolean
  ) {
    const style = BALL_STYLES[b.id];
    const r = b.sinking ? BALL_R * Math.max(0.28, 1 - b.sinkProgress * 0.65) : BALL_R;

    ctx.save();
    ctx.translate(b.x, b.y);

    // Clip sphere silhouette
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    // Base sphere color
    if (b.id === 0) {
      ctx.fillStyle = '#F7F7F2';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      if (showCueSpinDot && (Math.abs(spin.x) > 0.04 || Math.abs(spin.y) > 0.04)) {
        ctx.fillStyle = '#D62828';
        ctx.beginPath();
        ctx.arc(spin.x * r * 0.52, -spin.y * r * 0.52, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style.isStripe) {
      // Ivory white body + 3D-oriented colored equatorial band
      ctx.fillStyle = '#F6F6F1';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      const pole = rotateVecByQuat(0, 1, 0, b.quat);
      const bandAngle = Math.atan2(pole.y, pole.x) - Math.PI / 2;
      ctx.save();
      ctx.rotate(bandAngle);
      ctx.fillStyle = style.color;
      ctx.fillRect(-r * 1.1, -r * 0.52, r * 2.2, r * 1.04);
      ctx.restore();
    } else {
      ctx.fillStyle = style.color;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }

    // 3D-projected rotating white number badge on front hemisphere
    if (b.id !== 0) {
      const front = rotateVecByQuat(0, 0, 1, b.quat);
      if (quality === 'fallback') {
        // Always centered crisp flat fallback
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090B';
        ctx.font = `700 ${Math.max(8, Math.round(r * 0.72))}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(style.label, 0, 0.5);
      } else if (front.z > -0.15) {
        const px = front.x * r * 0.88;
        const py = front.y * r * 0.88;
        const foreshorten = Math.max(0.28, Math.min(1, front.z * 0.92 + 0.16));
        const badgeAngle = Math.atan2(front.y, front.x);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(badgeAngle);
        ctx.scale(foreshorten, 1);

        ctx.fillStyle = '#FAF9F5';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.47, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(-badgeAngle);
        ctx.fillStyle = '#09090B';
        ctx.font = `800 ${Math.max(8, Math.round(r * 0.68))}px Outfit, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(style.label, 0, 0.5);
        ctx.restore();
      }
    }

    // 3D spherical shading & glossy studio highlight
    if (quality !== 'fallback') {
      const shade = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.12, 0, 0, r * 1.05);
      shade.addColorStop(0, 'rgba(255,255,255,0.42)');
      shade.addColorStop(0.26, 'rgba(255,255,255,0.06)');
      shade.addColorStop(0.68, 'rgba(0,0,0,0.06)');
      shade.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = shade;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Tiny overhead lamp specular dot
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.33, -r * 0.36, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCueStick(
    ctx: CanvasRenderingContext2D,
    cue: BallState,
    aimAngle: number,
    power01: number,
    quality: GraphicsQuality,
    aiAnimating: boolean,
    cueDesign?: CueDesign
  ) {
    const pullback = 24 + power01 * 135;
    const stickLen = 368;

    const tipColor = aiAnimating ? '#F87171' : cueDesign?.tipColor ?? '#38BDF8';
    const shaftLight = aiAnimating ? '#FDE68A' : cueDesign?.shaftColor ?? '#F5DEB3';
    const shaftDark = aiAnimating ? '#B45309' : cueDesign?.shaftShade ?? '#B38644';
    const collarColor = aiAnimating ? '#EF4444' : cueDesign?.collarColor ?? '#10B981';
    const buttA = aiAnimating ? '#450A0A' : cueDesign?.buttPrimary ?? '#4A2511';
    const buttB = aiAnimating ? '#1C0202' : cueDesign?.buttSecondary ?? '#120804';
    const inlay = aiAnimating ? '#FCA5A5' : cueDesign?.inlayColor ?? '#D4A843';
    const glow = aiAnimating ? null : cueDesign?.glowColor ?? null;

    ctx.save();
    ctx.translate(cue.x, cue.y);
    ctx.rotate(aimAngle + Math.PI); // extends opposite shooting vector

    if (quality !== 'fallback') {
      if (glow) {
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12;
        ctx.fillStyle = glow;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(pullback + 10, -5, stickLen - 10, 10);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(pullback + 2, 4, stickLen, 7);
    }

    // Tip
    ctx.fillStyle = tipColor;
    ctx.fillRect(pullback, -3, 5, 6);

    // Brass ferrule
    ctx.fillStyle = '#F5E6C4';
    ctx.fillRect(pullback + 5, -3.2, 8, 6.4);

    // Tapered shaft
    const shaftGrad = ctx.createLinearGradient(0, -4, 0, 4);
    shaftGrad.addColorStop(0, shaftLight);
    shaftGrad.addColorStop(0.55, shaftLight);
    shaftGrad.addColorStop(1, shaftDark);
    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(pullback + 13, -3.2);
    ctx.lineTo(pullback + 180, -5.2);
    ctx.lineTo(pullback + 180, 5.2);
    ctx.lineTo(pullback + 13, 3.2);
    ctx.closePath();
    ctx.fill();

    // Accent inlay collar
    ctx.fillStyle = collarColor;
    ctx.fillRect(pullback + 180, -5.2, 13, 10.4);

    // Butt wrap
    const buttGrad = ctx.createLinearGradient(0, -7, 0, 7);
    buttGrad.addColorStop(0, buttA);
    buttGrad.addColorStop(0.5, buttB);
    buttGrad.addColorStop(1, buttA);
    ctx.fillStyle = buttGrad;
    ctx.beginPath();
    ctx.moveTo(pullback + 193, -5.2);
    ctx.lineTo(pullback + stickLen, -7.2);
    ctx.lineTo(pullback + stickLen, 7.2);
    ctx.lineTo(pullback + 193, 5.2);
    ctx.closePath();
    ctx.fill();

    // Decorative inlay diamond rings along butt
    ctx.fillStyle = inlay;
    ctx.fillRect(pullback + 220, -5.8, 6, 11.6);
    ctx.fillRect(pullback + 286, -6.4, 8, 12.8);
    this.drawDiamond(ctx, pullback + 256, 0, 4.4);

    // Gold/inlay butt cap
    ctx.fillStyle = inlay;
    ctx.fillRect(pullback + stickLen - 9, -7.2, 9, 14.4);

    ctx.restore();
  }

  private drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
