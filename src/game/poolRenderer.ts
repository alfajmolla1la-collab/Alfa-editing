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
  CueEffectStyle,
  GraphicsQuality,
  Quaternion,
  SpinOffset,
  TableThemeId,
} from '../types/pool';

import { drawStickerDecal } from './stickerCatalog';
import { PoolEffectsEngine, resolveEffectiveCueEffect } from './poolEffects';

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
  stickerId?: string;
  equippedRingColor?: string | null;
  timeSec?: number;
  effects?: PoolEffectsEngine;
  animationsEnabled?: boolean;
  effectIntensity?: number;
  cueEffectOverride?: CueEffectStyle;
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
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize offscreen table canvas.');
    }
    const theme = TABLE_THEMES[themeId] ?? TABLE_THEMES.royal_purple;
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

    // Outer hardwood rail body with rich beveled mahogany/walnut gradient
    const woodGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_TOTAL_H);
    woodGrad.addColorStop(0, theme.railWoodInner);
    woodGrad.addColorStop(0.18, theme.railWoodOuter);
    woodGrad.addColorStop(0.5, theme.railWoodOuter);
    woodGrad.addColorStop(0.82, theme.railWoodOuter);
    woodGrad.addColorStop(1, theme.railWoodInner);
    this.roundRect(ctx, 2, 2, LOGICAL_TOTAL_W - 4, LOGICAL_TOTAL_H - 4, 28);
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // Cached subtle woodgrain streaks along rails (zero per-frame cost!)
    if (quality !== 'fallback') {
      ctx.save();
      this.roundRect(ctx, 2, 2, LOGICAL_TOTAL_W - 4, LOGICAL_TOTAL_H - 4, 28);
      ctx.clip();
      ctx.fillStyle = theme.railGrain;
      for (let i = 0; i < 42; i++) {
        const y = (i / 42) * LOGICAL_TOTAL_H;
        ctx.fillRect(0, y, LOGICAL_TOTAL_W, 1.5);
      }
      ctx.restore();
    }

    // Inner beveled wood edge highlight
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    this.roundRect(ctx, 5, 5, LOGICAL_TOTAL_W - 10, LOGICAL_TOTAL_H - 10, 26);
    ctx.stroke();

    // Sculpted chrome/brass corner & side pocket castings matching screenshot
    const cornerSize = 48;
    const drawCasting = (cx: number, cy: number, cw: number, ch: number, rad: number) => {
      if (quality === 'fallback') {
        ctx.fillStyle = theme.trimGold;
      } else {
        const mg = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
        mg.addColorStop(0, theme.trimHighlight);
        mg.addColorStop(0.5, theme.trimGold);
        mg.addColorStop(1, '#334155');
        ctx.fillStyle = mg;
      }
      this.roundRect(ctx, cx, cy, cw, ch, rad);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.stroke();
    };
    drawCasting(2, 2, cornerSize, cornerSize, 20);
    drawCasting(LOGICAL_TOTAL_W - 2 - cornerSize, 2, cornerSize, cornerSize, 20);
    drawCasting(2, LOGICAL_TOTAL_H - 2 - cornerSize, cornerSize, cornerSize, 20);
    drawCasting(LOGICAL_TOTAL_W - 2 - cornerSize, LOGICAL_TOTAL_H - 2 - cornerSize, cornerSize, cornerSize, 20);
    drawCasting(LOGICAL_TOTAL_W / 2 - 42, 2, 84, 22, 8);
    drawCasting(LOGICAL_TOTAL_W / 2 - 42, LOGICAL_TOTAL_H - 24, 84, 22, 8);

    // Subtle dark groove outlining hardwood inner apron
    this.roundRect(ctx, 13, 13, LOGICAL_TOTAL_W - 26, LOGICAL_TOTAL_H - 26, 18);
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Ornate Gothic silver-chrome chains & purple jewels for Royal Purple table (cached once for 60 FPS!)
    if (themeId === 'royal_purple') {
      const drawChainLink = (lx: number, ly: number, horizontal: boolean) => {
        ctx.save();
        ctx.translate(lx, ly);
        if (!horizontal) ctx.rotate(Math.PI / 2);
        // Dark metallic base shadow
        ctx.strokeStyle = 'rgba(10,4,18,0.85)';
        ctx.lineWidth = 7.5;
        this.roundRect(ctx, -18, -6.5, 36, 13, 6);
        ctx.stroke();
        // Silver chrome link ring
        ctx.strokeStyle = '#DCE4EE';
        ctx.lineWidth = 3.8;
        this.roundRect(ctx, -18, -6.5, 36, 13, 6);
        ctx.stroke();
        // Violet inner accent rivet
        ctx.fillStyle = '#9333EA';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5D0FE';
        ctx.beginPath();
        ctx.arc(-0.8, -0.8, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const drawPurpleJewel = (jx: number, jy: number) => {
        ctx.save();
        ctx.translate(jx, jy);
        ctx.fillStyle = '#1E1B4B';
        this.drawDiamond(ctx, 0, 0, 8.2);
        ctx.fillStyle = '#E2E8F0';
        this.drawDiamond(ctx, 0, 0, 6.8);
        ctx.fillStyle = '#A855F7';
        this.drawDiamond(ctx, 0, 0, 5.1);
        ctx.fillStyle = '#FAF5FF';
        this.drawDiamond(ctx, -1.2, -1.2, 1.8);
        ctx.restore();
      };

      // Top & bottom rail chain spans (left and right of center pocket)
      const topY = R * 0.43;
      const botY = LOGICAL_TOTAL_H - R * 0.43;
      for (const sx of [125, 225, 325, 420, 664, 759, 859, 959]) {
        drawChainLink(sx, topY, true);
        drawChainLink(sx, botY, true);
      }
      for (const jx of [175, 275, 375, 709, 809, 909]) {
        drawPurpleJewel(jx, topY);
        drawPurpleJewel(jx, botY);
      }

      // Left & right rail chain spans
      const leftX = R * 0.43;
      const rightX = LOGICAL_TOTAL_W - R * 0.43;
      for (const sy of [130, 292, 454]) {
        drawChainLink(leftX, sy, false);
        drawChainLink(rightX, sy, false);
      }
      for (const jy of [211, 373]) {
        drawPurpleJewel(leftX, jy);
        drawPurpleJewel(rightX, jy);
      }
    }

    // Ornate Emerald Tribal Carved Wood Bands (amber/red/white medallion rings & chevron side panels)
    if (themeId === 'emerald') {
      const topY = R * 0.43;
      const botY = LOGICAL_TOTAL_H - R * 0.43;
      const leftX = R * 0.43;
      const rightX = LOGICAL_TOTAL_W - R * 0.43;

      const drawTribalMedallion = (mx: number, my: number) => {
        ctx.save();
        ctx.translate(mx, my);
        ctx.fillStyle = '#3B1D0A';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F5DEB3';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#B91C1C';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        this.drawDiamond(ctx, 0, 0, 3.4);
        ctx.restore();
      };

      const drawTribalStrip = (sx: number, sy: number, horizontal: boolean) => {
        ctx.save();
        ctx.translate(sx, sy);
        if (!horizontal) ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#2B1306';
        ctx.fillRect(-38, -8, 76, 16);
        for (let k = -2; k <= 2; k++) {
          ctx.fillStyle = k % 2 === 0 ? '#D97706' : '#DC2626';
          this.drawDiamond(ctx, k * 14, 0, 6.2);
          ctx.fillStyle = '#FEF3C7';
          this.drawDiamond(ctx, k * 14, 0, 2.5);
        }
        ctx.restore();
      };

      for (const mx of [135, 275, 415, 669, 809, 949]) {
        drawTribalMedallion(mx, topY);
        drawTribalMedallion(mx, botY);
      }
      for (const sy of [165, 292, 419]) {
        drawTribalStrip(leftX, sy, false);
        drawTribalStrip(rightX, sy, false);
      }
    }

    // Ornate Crimson Silver Filigree Scroll Brackets & Ruby-Gold Rail Inlays
    if (themeId === 'crimson_filigree') {
      const topY = R * 0.43;
      const botY = LOGICAL_TOTAL_H - R * 0.43;
      const leftX = R * 0.43;
      const rightX = LOGICAL_TOTAL_W - R * 0.43;

      const drawSilverFiligreeCorner = (cx: number, cy: number, flipX: number, flipY: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(flipX, flipY);
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(20, 20, 14, Math.PI * 0.85, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4, 34);
        ctx.quadraticCurveTo(22, 48, 54, 14);
        ctx.stroke();
        ctx.fillStyle = '#991B1B';
        this.drawDiamond(ctx, 18, 18, 5.2);
        ctx.fillStyle = '#F8FAFC';
        this.drawDiamond(ctx, 18, 18, 2.2);
        ctx.restore();
      };

      drawSilverFiligreeCorner(4, 4, 1, 1);
      drawSilverFiligreeCorner(LOGICAL_TOTAL_W - 4, 4, -1, 1);
      drawSilverFiligreeCorner(4, LOGICAL_TOTAL_H - 4, 1, -1);
      drawSilverFiligreeCorner(LOGICAL_TOTAL_W - 4, LOGICAL_TOTAL_H - 4, -1, -1);

      const drawRubyInlay = (rx: number, ry: number) => {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.fillStyle = '#CBD5E1';
        this.drawDiamond(ctx, 0, 0, 8.6);
        ctx.fillStyle = '#D97706';
        this.drawDiamond(ctx, 0, 0, 6.8);
        ctx.fillStyle = '#DC2626';
        this.drawDiamond(ctx, 0, 0, 4.9);
        ctx.fillStyle = '#FEE2E2';
        this.drawDiamond(ctx, -1.2, -1.2, 1.8);
        ctx.restore();
      };

      for (const rx of [165, 295, 425, 659, 789, 919]) {
        drawRubyInlay(rx, topY);
        drawRubyInlay(rx, botY);
      }
      for (const ry of [175, 292, 409]) {
        drawRubyInlay(leftX, ry);
        drawRubyInlay(rightX, ry);
      }
    }

    // Ornate Arctic Maple Blue-White Striped Chrome Rails & Red Maple Accents
    if (themeId === 'arctic_maple') {
      const topY = R * 0.43;
      const botY = LOGICAL_TOTAL_H - R * 0.43;
      const leftX = R * 0.43;
      const rightX = LOGICAL_TOTAL_W - R * 0.43;

      // Crisp ice-blue & silver racing stripes along rails
      ctx.save();
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(62, topY - 4, LOGICAL_TOTAL_W - 124, 8);
      ctx.fillRect(62, botY - 4, LOGICAL_TOTAL_W - 124, 8);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(62, topY - 1.5, LOGICAL_TOTAL_W - 124, 3);
      ctx.fillRect(62, botY - 1.5, LOGICAL_TOTAL_W - 124, 3);

      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(leftX - 4, 62, 8, LOGICAL_TOTAL_H - 124);
      ctx.fillRect(rightX - 4, 62, 8, LOGICAL_TOTAL_H - 124);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(leftX - 1.5, 62, 3, LOGICAL_TOTAL_H - 124);
      ctx.fillRect(rightX - 1.5, 62, 3, LOGICAL_TOTAL_H - 124);
      ctx.restore();

      const drawMapleEmblem = (ex: number, ey: number) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1D4ED8';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Stylized red maple-leaf crest
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(2, -2);
        ctx.lineTo(6.2, -3);
        ctx.lineTo(3.2, 1);
        ctx.lineTo(4.5, 4);
        ctx.lineTo(0.8, 3);
        ctx.lineTo(0.8, 6.2);
        ctx.lineTo(-0.8, 6.2);
        ctx.lineTo(-0.8, 3);
        ctx.lineTo(-4.5, 4);
        ctx.lineTo(-3.2, 1);
        ctx.lineTo(-6.2, -3);
        ctx.lineTo(-2, -2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      for (const ex of [200, 385, 699, 884]) {
        drawMapleEmblem(ex, topY);
        drawMapleEmblem(ex, botY);
      }
      drawMapleEmblem(leftX, LOGICAL_TOTAL_H * 0.5);
      drawMapleEmblem(rightX, LOGICAL_TOTAL_H * 0.5);
    }

    // Felt playing bed + rubber cushion bevel
    ctx.save();
    ctx.translate(R, R);

    // Outer rubber cushion lip
    this.roundRect(ctx, -10, -10, TABLE_W + 20, TABLE_H + 20, 8);
    ctx.fillStyle = theme.cushionColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Main tournament felt surface
    if (quality === 'fallback') {
      ctx.fillStyle = theme.feltBase;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
    } else {
      const feltGrad = ctx.createRadialGradient(
        TABLE_W * 0.5,
        TABLE_H * 0.48,
        55,
        TABLE_W * 0.5,
        TABLE_H * 0.5,
        TABLE_W * 0.62
      );
      feltGrad.addColorStop(0, theme.feltCenter);
      feltGrad.addColorStop(0.54, theme.feltBase);
      feltGrad.addColorStop(1, theme.feltEdge);
      ctx.fillStyle = feltGrad;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);

      // Fine woven baize felt texture (cached once for zero runtime FPS hit)
      if (quality === 'high' || quality === 'balanced') {
        const count = quality === 'high' ? 2400 : 950;
        ctx.fillStyle = 'rgba(255,255,255,0.02)';
        for (let i = 0; i < count; i++) {
          const gx = (i * 97 + (i % 7) * 13) % TABLE_W;
          const gy = (i * 53 + Math.floor(i / 11) * 9) % TABLE_H;
          ctx.fillRect(gx, gy, 2, 1);
        }
      }

      // Cushion overhang inner shadows for deep 3D slate bed depth
      const topS = ctx.createLinearGradient(0, 0, 0, 20);
      topS.addColorStop(0, 'rgba(0,0,0,0.46)');
      topS.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topS;
      ctx.fillRect(0, 0, TABLE_W, 20);

      const botS = ctx.createLinearGradient(0, TABLE_H - 20, 0, TABLE_H);
      botS.addColorStop(0, 'rgba(0,0,0,0)');
      botS.addColorStop(1, 'rgba(0,0,0,0.46)');
      ctx.fillStyle = botS;
      ctx.fillRect(0, TABLE_H - 20, TABLE_W, 20);

      const leftS = ctx.createLinearGradient(0, 0, 20, 0);
      leftS.addColorStop(0, 'rgba(0,0,0,0.40)');
      leftS.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leftS;
      ctx.fillRect(0, 0, 20, TABLE_H);

      const rightS = ctx.createLinearGradient(TABLE_W - 20, 0, TABLE_W, 0);
      rightS.addColorStop(0, 'rgba(0,0,0,0)');
      rightS.addColorStop(1, 'rgba(0,0,0,0.40)');
      ctx.fillStyle = rightS;
      ctx.fillRect(TABLE_W - 20, 0, 20, TABLE_H);

      // Subtle overhead stadium lamp specular sheen
      const sheen = ctx.createRadialGradient(
        TABLE_W * 0.5,
        TABLE_H * 0.44,
        10,
        TABLE_W * 0.5,
        TABLE_H * 0.44,
        TABLE_W * 0.34
      );
      sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
    }

    // Crisp head string (break line) & spots
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(HEAD_STRING_X, 0);
    ctx.lineTo(HEAD_STRING_X, TABLE_H);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.arc(HEAD_STRING_X, TABLE_H / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(FOOT_SPOT_X, FOOT_SPOT_Y, 5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle center emblem ring
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(TABLE_W / 2, TABLE_H / 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    // Gothic Top Hat 8-Ball watermark on Royal Purple table felt
    if (themeId === 'royal_purple') {
      ctx.save();
      ctx.translate(TABLE_W * 0.5, TABLE_H * 0.5);
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#2B0D47';
      // 8-ball silhouette body
      ctx.beginPath();
      ctx.arc(0, 22, 62, 0, Math.PI * 2);
      ctx.fill();
      // Top hat brim
      ctx.beginPath();
      ctx.ellipse(2, -32, 74, 15, -0.18, 0, Math.PI * 2);
      ctx.fill();
      // Top hat crown
      ctx.save();
      ctx.rotate(-0.18);
      this.roundRect(ctx, -40, -106, 80, 74, 12);
      ctx.fill();
      ctx.fillStyle = '#581C87';
      ctx.fillRect(-40, -52, 80, 14);
      ctx.restore();
      // White inner 8 circle
      ctx.fillStyle = '#C4B5FD';
      ctx.beginPath();
      ctx.arc(16, 30, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B0D47';
      ctx.font = '900 30px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('8', 16, 32);
      ctx.restore();
    }

    // Sculpted dark leather pockets with beveled inner rim
    for (const p of POCKETS) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 2, 0, Math.PI * 2);
      if (quality === 'fallback') {
        ctx.fillStyle = '#070709';
      } else {
        const pg = ctx.createRadialGradient(p.x, p.y, p.radius * 0.2, p.x, p.y, p.radius + 2);
        pg.addColorStop(0, '#000000');
        pg.addColorStop(0.72, '#08080b');
        pg.addColorStop(1, '#3b2420');
        ctx.fillStyle = pg;
      }
      ctx.fill();
    }

    ctx.restore();

    // Aligned pearl diamond aiming sights along wooden rails (skip on ornate pre-decorated themes)
    if (
      themeId !== 'royal_purple' &&
      themeId !== 'emerald' &&
      themeId !== 'crimson_filigree' &&
      themeId !== 'arctic_maple'
    ) {
      ctx.fillStyle = '#F5EFE0';
      const sightOffsetsX = [1, 2, 3, 5, 6, 7];
      for (const idx of sightOffsetsX) {
        const sx = R + (TABLE_W / 8) * idx;
        this.drawDiamond(ctx, sx, R * 0.43, 3.8);
        this.drawDiamond(ctx, sx, LOGICAL_TOTAL_H - R * 0.43, 3.8);
      }
      const sightOffsetsY = [1, 2, 3];
      for (const idx of sightOffsetsY) {
        const sy = R + (TABLE_H / 4) * idx;
        this.drawDiamond(ctx, R * 0.43, sy, 3.8);
        this.drawDiamond(ctx, LOGICAL_TOTAL_W - R * 0.43, sy, 3.8);
      }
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
    const safeThemeId: TableThemeId = TABLE_THEMES[opts.themeId] ? opts.themeId : 'royal_purple';
    const theme = TABLE_THEMES[safeThemeId];
    const cache = this.ensureTableCache(safeThemeId, opts.quality);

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

    // Fill 100% of available landscape viewport with zero unnecessary border margin
    const padX = 0;
    const padY = 0;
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

    // Subtle metallic right-side ball return rail accent on Royal Purple table
    if (opts.themeId === 'royal_purple') {
      ctx.save();
      ctx.strokeStyle = 'rgba(203,213,225,0.48)';
      ctx.lineWidth = 4;
      this.roundRect(ctx, LOGICAL_TOTAL_W - 2, 118, 22, 310, 11);
      ctx.stroke();
      ctx.restore();
    }

    // Enter playing surface coordinate space
    ctx.save();
    ctx.translate(RAIL_THICKNESS, RAIL_THICKNESS);

    // Subtle equipped Table Ring crest ring stamped around center felt
    if (opts.equippedRingColor) {
      ctx.save();
      ctx.strokeStyle = opts.equippedRingColor;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(TABLE_W * 0.5, TABLE_H * 0.5, 112, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(TABLE_W * 0.5, TABLE_H * 0.5, 122, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Decorative Table Sticker printed subtly into the felt (never blocks gameplay!)
    if (opts.stickerId && opts.stickerId !== 'none') {
      drawStickerDecal(ctx, opts.stickerId, TABLE_W * 0.5, TABLE_H * 0.5, 92);
    }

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

    // 3b. Subtle expanding pocket glow ripple when a ball drops (skipped on fallback quality)
    if (opts.quality !== 'fallback') {
      for (const b of opts.balls) {
        if (!b.sinking || b.pocketed) continue;
        const p = Math.max(0, Math.min(1, b.sinkProgress));
        const glowR = BALL_R * (1.25 + p * 1.45);
        const alpha = (1 - p) * 0.72;
        const isEight = b.id === 8;
        ctx.save();
        ctx.strokeStyle = isEight
          ? `rgba(251, 191, 36, ${alpha.toFixed(3)})`
          : `rgba(255, 250, 220, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = isEight ? 4.2 : 3.2;
        ctx.beginPath();
        ctx.arc(b.sinkPocketX, b.sinkPocketY, glowR, 0, Math.PI * 2);
        ctx.stroke();

        const radial = ctx.createRadialGradient(
          b.sinkPocketX,
          b.sinkPocketY,
          BALL_R * 0.25,
          b.sinkPocketX,
          b.sinkPocketY,
          glowR * 1.1
        );
        radial.addColorStop(
          0,
          isEight
            ? `rgba(251, 191, 36, ${(alpha * 0.42).toFixed(3)})`
            : `rgba(110, 231, 183, ${(alpha * 0.34).toFixed(3)})`
        );
        radial.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = radial;
        ctx.beginPath();
        ctx.arc(b.sinkPocketX, b.sinkPocketY, glowR * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const animationsEnabled = opts.animationsEnabled ?? true;
    const intensity01 = Math.max(0, Math.min(1, (opts.effectIntensity ?? 85) / 100));
    const cueEffect = resolveEffectiveCueEffect(opts.cueDesign, opts.cueEffectOverride ?? 'auto');

    // 3c. Moving ball trails & expanding impact shockwaves under balls
    if (opts.effects) {
      opts.effects.drawUnderBalls(ctx, opts.quality, intensity01, animationsEnabled);
    }

    // 4. Draw 3D-Shaded Rotating Pool Balls (1–15 + Cue Ball)
    for (const b of opts.balls) {
      if (b.pocketed || !Number.isFinite(b.x) || !Number.isFinite(b.y) || !BALL_STYLES[b.id]) continue;
      this.drawBall3D(ctx, b, opts.quality, opts.spin, opts.showCue);
    }

    // 4b. Sparks, lightning arcs, impact flash & confetti bursts over balls
    if (opts.effects) {
      opts.effects.drawOverBalls(ctx, opts.quality, intensity01, animationsEnabled);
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

    // 6. Draw Cue Stick with realistic taper, strike follow-through animation & elemental aura
    const strikeState = opts.effects?.getCueStrikeOffset(opts.power01);
    const showStrikeCue = Boolean(animationsEnabled && strikeState?.active && opts.effects);
    if ((opts.showCue || showStrikeCue) && cue && !cue.pocketed && !cue.sinking) {
      this.drawCueStick(
        ctx,
        showStrikeCue ? { ...cue, x: opts.effects!.cueStrikeX, y: opts.effects!.cueStrikeY } : cue,
        showStrikeCue ? opts.effects!.cueStrikeAngle : opts.aimAngle,
        opts.power01,
        opts.quality,
        opts.aiAnimating,
        opts.cueDesign,
        opts.timeSec ?? 0,
        showStrikeCue ? strikeState!.pullback : undefined,
        opts.effects,
        animationsEnabled ? cueEffect : 'none',
        intensity01
      );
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

    // 3D spherical shading & dual glossy studio highlight
    if (quality !== 'fallback') {
      const shade = ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.1, 0, 0, r * 1.06);
      shade.addColorStop(0, 'rgba(255,255,255,0.48)');
      shade.addColorStop(0.24, 'rgba(255,255,255,0.08)');
      shade.addColorStop(0.65, 'rgba(0,0,0,0.08)');
      shade.addColorStop(1, 'rgba(0,0,0,0.52)');
      ctx.fillStyle = shade;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Soft overhead lamp specular reflection
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.34, -r * 0.38, r * 0.24, r * 0.14, -0.62, 0, Math.PI * 2);
      ctx.fill();

      // Secondary crisp pinpoint gleam
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(-r * 0.26, -r * 0.42, r * 0.08, 0, Math.PI * 2);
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
    cueDesign?: CueDesign,
    timeSec = 0,
    pullbackOverride?: number,
    effects?: PoolEffectsEngine,
    cueEffect: ReturnType<typeof resolveEffectiveCueEffect> = 'none',
    intensity01 = 0.85
  ) {
    const pullback = pullbackOverride ?? 24 + power01 * 135;
    const stickLen = 368;

    const tipColor = aiAnimating ? '#F87171' : cueDesign?.tipColor ?? '#38BDF8';
    const shaftLight = aiAnimating ? '#FDE68A' : cueDesign?.shaftColor ?? '#F5DEB3';
    const shaftDark = aiAnimating ? '#B45309' : cueDesign?.shaftShade ?? '#B38644';
    const collarColor = aiAnimating ? '#EF4444' : cueDesign?.collarColor ?? '#10B981';
    const buttA = aiAnimating ? '#450A0A' : cueDesign?.buttPrimary ?? '#4A2511';
    const buttB = aiAnimating ? '#1C0202' : cueDesign?.buttSecondary ?? '#120804';
    const inlay = aiAnimating ? '#FCA5A5' : cueDesign?.inlayColor ?? '#D4A843';
    const glow = aiAnimating ? null : cueDesign?.glowColor ?? null;
    const isAnimatedTier =
      !aiAnimating &&
      cueDesign &&
      (cueDesign.tier === 'legendary' || cueDesign.tier === 'epic');

    ctx.save();
    ctx.translate(cue.x, cue.y);
    ctx.rotate(aimAngle + Math.PI); // extends opposite shooting vector

    if (quality !== 'fallback') {
      if (glow) {
        const pulse = isAnimatedTier ? 0.24 + 0.14 * Math.sin(timeSec * 4.5) : 0.22;
        ctx.save();
        ctx.shadowColor = glow;
        ctx.shadowBlur = isAnimatedTier ? 16 + 6 * Math.sin(timeSec * 4.5) : 12;
        ctx.fillStyle = glow;
        ctx.globalAlpha = pulse;
        ctx.fillRect(pullback + 8, -5.5, stickLen - 8, 11);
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

    // Animated energy shimmer streak sweeping along Legendary & Epic cues
    if (quality !== 'fallback' && isAnimatedTier && glow) {
      const sweep = (timeSec * 0.72) % 1;
      const sx = pullback + stickLen - sweep * stickLen;
      const grad = ctx.createLinearGradient(sx - 38, 0, sx + 38, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.75)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = cueDesign?.tier === 'legendary' ? 0.68 : 0.45;
      ctx.fillRect(Math.max(pullback + 4, sx - 38), -6.5, 76, 13);

      // Tip energy flare for Legendary cues
      if (cueDesign?.tier === 'legendary') {
        const flareR = 5.5 + 2.2 * Math.sin(timeSec * 7);
        const flare = ctx.createRadialGradient(pullback + 2, 0, 0.5, pullback + 2, 0, flareR);
        flare.addColorStop(0, '#FFFFFF');
        flare.addColorStop(0.45, glow);
        flare.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(pullback + 2, 0, flareR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Elemental orbiting sparkles & aura along cue stick (Fire / Lightning / Golden / Diamond / Neon / Rainbow / Crown)
    if (effects && !aiAnimating && cueEffect !== 'none') {
      effects.drawCueAura(ctx, pullback, stickLen, timeSec, cueEffect, intensity01, quality);
    }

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
