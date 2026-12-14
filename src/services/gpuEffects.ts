import { ALL_STUDIO_EFFECTS, RenderEngineMode, StudioEffectPreset } from '../data/effectsCatalog';
import { EffectKeyframe } from '../types/editor';

export function evaluateEffectIntensityAtTime(
  baseIntensity: number,
  keyframes: EffectKeyframe[] | undefined,
  localTime: number
): number {
  if (!keyframes || keyframes.length === 0) return baseIntensity;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (localTime <= sorted[0].time) return sorted[0].intensity;
  const last = sorted[sorted.length - 1];
  if (localTime >= last.time) return last.intensity;

  for (let i = 0; i < sorted.length - 1; i++) {
    const k1 = sorted[i];
    const k2 = sorted[i + 1];
    if (localTime >= k1.time && localTime <= k2.time) {
      const span = Math.max(0.0001, k2.time - k1.time);
      const t = (localTime - k1.time) / span;
      return k1.intensity + (k2.intensity - k1.intensity) * t;
    }
  }
  return baseIntensity;
}

export function findEffectPreset(presetId: string): StudioEffectPreset | undefined {
  if (!presetId || presetId === 'none') return undefined;
  const exact = ALL_STUDIO_EFFECTS.find((e) => e.id === presetId);
  if (exact) return exact;
  // Backward compatibility with legacy short IDs ('vhs', 'glitch', 'chromatic', 'grain', 'shake', 'pulse', 'mirror', 'halftone')
  const legacyMap: Record<string, string> = {
    vhs: 'fx-vhs',
    glitch: 'fx-glitch',
    chromatic: 'fx-chromatic',
    grain: 'fx-film-grain',
    shake: 'fx-shake',
    pulse: 'fx-3d-zoom',
    mirror: 'fx-mirror',
    halftone: 'fx-cinematic',
  };
  const mappedId = legacyMap[presetId];
  return mappedId ? ALL_STUDIO_EFFECTS.find((e) => e.id === mappedId) : undefined;
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '8b5cf6', 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

// Shader mode IDs for GPU pixel pass
const SHADER_MODE_MAP: Partial<Record<RenderEngineMode, number>> = {
  rgbSplit: 1,
  chromatic: 2,
  glitch: 3,
  pixelate: 4,
  zoomBlur: 5,
  radialBlur: 6,
  gaussianBlur: 7,
  lensBlur: 8,
  ripple: 9,
  wave: 10,
  distortion: 11,
  mirror: 12,
  cartoon: 13,
  sketch: 14,
  negative: 15,
  hologram: 16,
  vhs: 17,
  retroFilm: 18,
  vintage: 19,
  bloom: 20,
  neonGlow: 21,
  rgbNeon: 22,
  hdr: 23,
  cinematic: 24,
  motionBlur: 25,
};

class GpuEffectsEngine {
  private glCanvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private initialized = false;
  private supported = true;

  private snapCanvas: HTMLCanvasElement | null = null;
  private snapCtx: CanvasRenderingContext2D | null = null;
  private preOpCanvas: HTMLCanvasElement | null = null;
  private preOpCtx: CanvasRenderingContext2D | null = null;
  private postOpCanvas: HTMLCanvasElement | null = null;
  private postOpCtx: CanvasRenderingContext2D | null = null;
  private thumbCache = new Map<string, string>();
  private defaultThumbSample: HTMLCanvasElement | null = null;

  private ensureContext(): boolean {
    if (!this.supported) return false;
    if (this.initialized && this.gl && this.program) return true;

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', {
        premultipliedAlpha: false,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        this.supported = false;
        return false;
      }

      const vsSrc = `
        attribute vec2 a_pos;
        varying vec2 v_uv;
        void main() {
          v_uv = a_pos * 0.5 + 0.5;
          v_uv.y = 1.0 - v_uv.y;
          gl_Position = vec4(a_pos, 0.0, 1.0);
        }
      `;

      const fsSrc = `
        precision mediump float;
        varying vec2 v_uv;
        uniform sampler2D u_tex;
        uniform vec2 u_texel;
        uniform int u_mode;
        uniform float u_amp;
        uniform float u_time;
        uniform float u_variant;
        uniform vec3 u_tint;
        uniform vec3 u_sec;
        uniform float u_blur;
        uniform float u_glow;

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        float rand(vec2 co) {
          return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          vec2 uv = v_uv;
          vec4 outCol = texture2D(u_tex, uv);

          if (u_mode == 1) {
            // RGB Split
            float off = 0.022 * u_amp;
            vec2 dir = u_variant > 1.5 ? vec2(off, off * 0.7) : vec2(off, 0.0);
            float r = texture2D(u_tex, clamp(uv + dir, 0.0, 1.0)).r;
            float g = outCol.g;
            float b = texture2D(u_tex, clamp(uv - dir, 0.0, 1.0)).b;
            outCol = vec4(r, g, b, outCol.a);
          } else if (u_mode == 2) {
            // Chromatic Aberration (radial)
            vec2 delta = (uv - 0.5) * 0.032 * u_amp;
            float r = texture2D(u_tex, clamp(uv + delta, 0.0, 1.0)).r;
            float g = outCol.g;
            float b = texture2D(u_tex, clamp(uv - delta, 0.0, 1.0)).b;
            outCol = vec4(r, g, b, outCol.a);
          } else if (u_mode == 3) {
            // Glitch
            float band = floor(uv.y * 22.0);
            float n = rand(vec2(band, floor(u_time * 14.0)));
            float shift = n > 0.72 ? (n - 0.86) * 0.12 * u_amp : 0.0;
            vec2 guv = vec2(fract(uv.x + shift), uv.y);
            float r = texture2D(u_tex, clamp(guv + vec2(0.012 * u_amp, 0.0), 0.0, 1.0)).r;
            float g = texture2D(u_tex, guv).g;
            float b = texture2D(u_tex, clamp(guv - vec2(0.012 * u_amp, 0.0), 0.0, 1.0)).b;
            float scan = sin(uv.y * 240.0) * 0.06 * u_amp;
            outCol = vec4(clamp(vec3(r, g, b) + scan, 0.0, 1.0), outCol.a);
          } else if (u_mode == 4) {
            // Pixelate
            float cells = mix(140.0, 18.0, clamp(u_amp * 0.85, 0.0, 1.0));
            vec2 puv = floor(uv * cells) / cells;
            outCol = texture2D(u_tex, clamp(puv, 0.0, 1.0));
          } else if (u_mode == 5) {
            // Zoom Blur
            vec3 acc = vec3(0.0);
            vec2 dir = (0.5 - uv) * 0.045 * u_amp;
            for (int i = 0; i < 8; i++) {
              float t = float(i) / 7.0;
              acc += texture2D(u_tex, clamp(uv + dir * t, 0.0, 1.0)).rgb;
            }
            outCol = vec4(acc / 8.0, outCol.a);
          } else if (u_mode == 6) {
            // Radial Blur (rotational)
            vec2 c = uv - 0.5;
            vec3 acc = vec3(0.0);
            for (int i = -3; i <= 3; i++) {
              float ang = float(i) * 0.025 * u_amp;
              float cs = cos(ang);
              float sn = sin(ang);
              vec2 ruv = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs) + 0.5;
              acc += texture2D(u_tex, clamp(ruv, 0.0, 1.0)).rgb;
            }
            outCol = vec4(acc / 7.0, outCol.a);
          } else if (u_mode == 7 || u_mode == 8) {
            // Gaussian & Lens Blur
            float rad = (u_mode == 8 ? 5.5 : 4.0) * u_amp + u_blur * 0.25;
            vec3 acc = outCol.rgb;
            float total = 1.0;
            for (int i = 0; i < 12; i++) {
              float a = float(i) * 0.523598;
              vec2 off = vec2(cos(a), sin(a)) * u_texel * rad;
              vec3 s = texture2D(u_tex, clamp(uv + off, 0.0, 1.0)).rgb;
              float w = u_mode == 8 ? (0.7 + luma(s) * 0.8) : 1.0;
              acc += s * w;
              total += w;
            }
            outCol = vec4(acc / total, outCol.a);
          } else if (u_mode == 9) {
            // Ripple
            vec2 c = uv - 0.5;
            float dist = length(c);
            float wave = sin(dist * 34.0 - u_time * 7.0) * 0.024 * u_amp * smoothstep(0.75, 0.05, dist);
            vec2 ruv = uv + normalize(c + 0.0001) * wave;
            outCol = texture2D(u_tex, clamp(ruv, 0.0, 1.0));
          } else if (u_mode == 10) {
            // Wave
            float dx = sin(uv.y * 18.0 + u_time * 5.0) * 0.025 * u_amp;
            float dy = cos(uv.x * 12.0 + u_time * 4.0) * 0.01 * u_amp;
            outCol = texture2D(u_tex, clamp(uv + vec2(dx, dy), 0.0, 1.0));
          } else if (u_mode == 11) {
            // Distortion (Barrel / Pincushion)
            vec2 c = (uv - 0.5) * 2.0;
            float r2 = dot(c, c);
            float k = (u_variant > 1.5 ? -0.35 : 0.45) * u_amp;
            vec2 duv = (c * (1.0 + k * r2)) * 0.5 + 0.5;
            outCol = texture2D(u_tex, clamp(duv, 0.0, 1.0));
          } else if (u_mode == 12) {
            // Mirror (left-right, kaleido, top-bottom)
            vec2 muv = uv;
            if (u_variant < 0.5) {
              muv.x = uv.x > 0.5 ? 1.0 - uv.x : uv.x;
            } else if (u_variant < 1.5) {
              muv.x = abs(uv.x - 0.5) * 2.0;
              muv.y = abs(uv.y - 0.5) * 2.0;
              muv = clamp(muv * 0.5 + 0.25, 0.0, 1.0);
            } else {
              muv.y = uv.y > 0.5 ? 1.0 - uv.y : uv.y;
            }
            outCol = mix(outCol, texture2D(u_tex, muv), clamp(u_amp, 0.0, 1.0));
          } else if (u_mode == 13 || u_mode == 14) {
            // Cartoon or Sketch (Sobel edge detection)
            vec3 tl = texture2D(u_tex, clamp(uv + vec2(-1.0, -1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
            vec3 tr = texture2D(u_tex, clamp(uv + vec2( 1.0, -1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
            vec3 bl = texture2D(u_tex, clamp(uv + vec2(-1.0,  1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
            vec3 br = texture2D(u_tex, clamp(uv + vec2( 1.0,  1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
            float gx = luma(tr + br) - luma(tl + bl);
            float gy = luma(bl + br) - luma(tl + tr);
            float edge = clamp(sqrt(gx * gx + gy * gy) * 3.0, 0.0, 1.0);
            if (u_mode == 13) {
              vec3 poster = floor(outCol.rgb * 5.0 + 0.5) / 5.0;
              vec3 cel = poster * (1.0 - edge * 0.85);
              outCol = vec4(mix(outCol.rgb, cel, u_amp), outCol.a);
            } else {
              float ink = clamp(1.0 - edge * 1.45, 0.0, 1.0);
              vec3 paper = mix(vec3(0.95), vec3(0.1), 1.0 - ink);
              outCol = vec4(mix(outCol.rgb, paper, u_amp), outCol.a);
            }
          } else if (u_mode == 15) {
            // Negative
            vec3 inv = 1.0 - outCol.rgb;
            if (u_variant > 0.5) {
              inv = mix(inv, u_tint * luma(inv) * 1.6, 0.45);
            }
            outCol = vec4(mix(outCol.rgb, inv, u_amp), outCol.a);
          } else if (u_mode == 16) {
            // Hologram
            float scan = 0.72 + 0.28 * sin(uv.y * 210.0 + u_time * 18.0);
            float flicker = 0.85 + 0.15 * sin(u_time * 32.0);
            float lum = luma(outCol.rgb);
            vec3 holo = mix(u_sec, u_tint, lum) * (lum * 1.45 + 0.15) * scan * flicker;
            outCol = vec4(mix(outCol.rgb, holo, clamp(u_amp * 0.9, 0.0, 1.0)), outCol.a);
          } else if (u_mode == 17) {
            // VHS
            float jitter = (rand(vec2(floor(uv.y * 60.0), floor(u_time * 20.0))) - 0.5) * 0.012 * u_amp;
            float r = texture2D(u_tex, clamp(uv + vec2(jitter + 0.008 * u_amp, 0.0), 0.0, 1.0)).r;
            float g = texture2D(u_tex, clamp(uv + vec2(jitter, 0.0), 0.0, 1.0)).g;
            float b = texture2D(u_tex, clamp(uv + vec2(jitter - 0.008 * u_amp, 0.0), 0.0, 1.0)).b;
            float barY = fract(u_time * 0.25);
            float barMask = smoothstep(0.06, 0.0, abs(uv.y - barY));
            float lines = 1.0 - 0.14 * u_amp * (0.5 + 0.5 * sin(uv.y * 300.0));
            vec3 col = vec3(r, g, b) * lines + u_tint * barMask * 0.22 * u_amp;
            outCol = vec4(clamp(col, 0.0, 1.0), outCol.a);
          } else if (u_mode == 18 || u_mode == 19) {
            // Retro Film / Vintage
            vec3 c = outCol.rgb;
            vec3 sep = vec3(
              dot(c, vec3(0.393, 0.769, 0.189)),
              dot(c, vec3(0.349, 0.686, 0.168)),
              dot(c, vec3(0.272, 0.534, 0.131))
            );
            float grain = (rand(uv + fract(u_time)) - 0.5) * 0.11 * u_amp;
            float vig = smoothstep(0.95, 0.35, length(uv - 0.5));
            vec3 warm = mix(c, sep, (u_mode == 19 ? 0.68 : 0.42) * u_amp) + grain;
            warm *= mix(1.0, vig, 0.45 * u_amp);
            outCol = vec4(clamp(warm, 0.0, 1.0), outCol.a);
          } else if (u_mode == 20 || u_mode == 21 || u_mode == 22) {
            // Bloom / Neon Glow / RGB Neon
            vec3 bloom = vec3(0.0);
            for (int i = 0; i < 8; i++) {
              float a = float(i) * 0.785398;
              vec2 off = vec2(cos(a), sin(a)) * u_texel * (5.5 + u_blur * 0.3);
              vec3 s = texture2D(u_tex, clamp(uv + off, 0.0, 1.0)).rgb;
              bloom += s * smoothstep(0.28, 0.92, luma(s));
            }
            bloom *= 0.18;
            if (u_mode == 22) {
              vec3 tl = texture2D(u_tex, clamp(uv + vec2(-1.0, -1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
              vec3 br = texture2D(u_tex, clamp(uv + vec2( 1.0,  1.0) * u_texel * 2.0, 0.0, 1.0)).rgb;
              float edge = clamp(length(br - tl) * 2.2, 0.0, 1.0);
              vec3 cyc = mix(u_tint, u_sec, 0.5 + 0.5 * sin(u_time * 4.0 + uv.x * 4.0));
              outCol = vec4(clamp(outCol.rgb * 0.75 + cyc * edge * 1.45 * u_amp + bloom * u_tint, 0.0, 1.0), outCol.a);
            } else if (u_mode == 21) {
              outCol = vec4(clamp(outCol.rgb + mix(bloom, u_tint * luma(bloom) * 1.8, 0.55) * u_amp * 1.4, 0.0, 1.0), outCol.a);
            } else {
              outCol = vec4(clamp(outCol.rgb + mix(bloom, u_tint * luma(bloom), 0.35) * u_amp * 1.3, 0.0, 1.0), outCol.a);
            }
          } else if (u_mode == 23) {
            // HDR Clarity
            vec3 avg = (
              texture2D(u_tex, clamp(uv + u_texel * 2.5, 0.0, 1.0)).rgb +
              texture2D(u_tex, clamp(uv - u_texel * 2.5, 0.0, 1.0)).rgb
            ) * 0.5;
            vec3 detail = outCol.rgb - avg;
            vec3 punched = clamp((outCol.rgb + detail * 1.65 * u_amp - 0.5) * (1.0 + 0.25 * u_amp) + 0.5, 0.0, 1.0);
            outCol = vec4(punched, outCol.a);
          } else if (u_mode == 24) {
            // Cinematic T&O contrast + letterbox
            vec3 c = outCol.rgb;
            float lum = luma(c);
            vec3 toned = mix(c * vec3(0.86, 0.98, 1.08), c * vec3(1.12, 0.98, 0.85), lum);
            c = mix(c, toned, u_amp * 0.8);
            c = clamp((c - 0.5) * (1.0 + 0.22 * u_amp) + 0.5, 0.0, 1.0);
            float bar = u_variant > 0.5 ? 0.11 : 0.08;
            if (uv.y < bar * u_amp || uv.y > 1.0 - bar * u_amp) {
              c = vec3(0.0);
            }
            outCol = vec4(c, outCol.a);
          } else if (u_mode == 25) {
            // Motion Blur (horizontal directional multi-tap)
            vec3 acc = vec3(0.0);
            for (int i = -3; i <= 3; i++) {
              vec2 off = vec2(float(i) * 0.008 * u_amp, 0.0);
              acc += texture2D(u_tex, clamp(uv + off, 0.0, 1.0)).rgb;
            }
            outCol = vec4(acc / 7.0, outCol.a);
          }

          // Optional additive extra blur + glow slider from Studio Adjust controls
          if (u_glow > 0.02) {
            vec3 gBloom = vec3(0.0);
            for (int i = 0; i < 6; i++) {
              float a = float(i) * 1.04719;
              vec3 s = texture2D(u_tex, clamp(uv + vec2(cos(a), sin(a)) * u_texel * 7.0, 0.0, 1.0)).rgb;
              gBloom += s * smoothstep(0.35, 0.95, luma(s));
            }
            outCol.rgb = clamp(outCol.rgb + (gBloom / 6.0) * mix(vec3(1.0), u_tint, 0.5) * u_glow * 1.2, 0.0, 1.0);
          }

          gl_FragColor = outCol;
        }
      `;

      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type)!;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh) || 'Effects shader error');
        }
        return sh;
      };

      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram()!;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error('Effects program link error');
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      this.glCanvas = canvas;
      this.gl = gl;
      this.program = prog;
      this.texture = tex;
      this.initialized = true;
      return true;
    } catch {
      this.supported = false;
      return false;
    }
  }

  private getSnapshot(ctx: CanvasRenderingContext2D, w: number, h: number): HTMLCanvasElement {
    if (!this.snapCanvas) {
      this.snapCanvas = document.createElement('canvas');
      this.snapCtx = this.snapCanvas.getContext('2d');
    }
    if (this.snapCanvas.width !== w || this.snapCanvas.height !== h) {
      this.snapCanvas.width = w;
      this.snapCanvas.height = h;
    }
    this.snapCtx!.clearRect(0, 0, w, h);
    this.snapCtx!.drawImage(ctx.canvas, 0, 0, w, h);
    return this.snapCanvas;
  }

  private captureBuffer(
    which: 'pre' | 'post',
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number
  ): HTMLCanvasElement {
    let canvas = which === 'pre' ? this.preOpCanvas : this.postOpCanvas;
    let bctx = which === 'pre' ? this.preOpCtx : this.postOpCtx;
    if (!canvas) {
      canvas = document.createElement('canvas');
      bctx = canvas.getContext('2d');
      if (which === 'pre') {
        this.preOpCanvas = canvas;
        this.preOpCtx = bctx;
      } else {
        this.postOpCanvas = canvas;
        this.postOpCtx = bctx;
      }
    }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    bctx!.clearRect(0, 0, w, h);
    bctx!.drawImage(ctx.canvas, 0, 0, w, h);
    return canvas;
  }

  private renderProceduralOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    preset: StudioEffectPreset,
    amp: number,
    animTime: number,
    blurRadius: number,
    glowIntensity: number,
    sizeScale = 1
  ) {
    const mode = preset.engineMode;
    const tHex = preset.tintHex;
    const sHex = preset.secondaryHex;

    ctx.save();

    if (mode === 'shake' || mode === 'zoom3d') {
      const snap = this.getSnapshot(ctx, w, h);
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      if (mode === 'shake') {
        const dx = Math.sin(animTime * 36) * 18 * amp;
        const dy = Math.cos(animTime * 29) * 14 * amp;
        const rot = Math.sin(animTime * 21) * 0.025 * amp;
        ctx.translate(dx, dy);
        ctx.rotate(rot);
        ctx.scale(1 + 0.08 * amp, 1 + 0.08 * amp);
      } else {
        const zoom = 1 + (0.5 + 0.5 * Math.sin(animTime * 4.5)) * 0.24 * amp;
        const tilt = Math.sin(animTime * 3.1) * 0.04 * amp;
        ctx.rotate(tilt);
        ctx.scale(zoom, zoom);
      }
      ctx.drawImage(snap, -w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }

    if (mode === 'flash' || mode === 'strobe' || mode === 'colorFlash') {
      let pulse = 0;
      if (mode === 'flash') {
        pulse = Math.pow(Math.max(0, Math.sin(animTime * Math.PI * 3.2)), 5) * 0.85 * amp;
        ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(3)})`;
      } else if (mode === 'strobe') {
        const dark = Math.sin(animTime * Math.PI * 12) < 0;
        ctx.fillStyle = dark
          ? `rgba(0,0,0,${(0.75 * amp).toFixed(3)})`
          : `rgba(255,255,255,${(0.45 * amp).toFixed(3)})`;
      } else {
        const cycle = Math.sin(animTime * Math.PI * 4.5);
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.max(0, Math.abs(cycle) * 0.65 * amp);
        ctx.fillStyle = cycle >= 0 ? tHex : sHex;
      }
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    if (mode === 'lensFlare') {
      ctx.globalCompositeOperation = 'screen';
      const fx = w * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(animTime * 1.4)));
      const fy = h * 0.34;
      const rad = ctx.createRadialGradient(fx, fy, 4, fx, fy, w * 0.45 * sizeScale);
      rad.addColorStop(0, `rgba(255,255,255,${(0.85 * amp).toFixed(2)})`);
      rad.addColorStop(0.25, tHex);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      // Horizontal anamorphic streak
      const streak = ctx.createLinearGradient(0, fy, w, fy);
      streak.addColorStop(0, 'rgba(0,0,0,0)');
      streak.addColorStop(0.5, tHex);
      streak.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.65 * amp;
      ctx.fillStyle = streak;
      ctx.fillRect(0, fy - h * 0.015 * sizeScale, w, h * 0.03 * sizeScale);
      ctx.restore();
      return;
    }

    if (mode === 'lightLeak') {
      ctx.globalCompositeOperation = 'screen';
      const lx = w * (0.15 + 0.3 * Math.sin(animTime * 1.3));
      const g = ctx.createRadialGradient(lx, h * 0.25, 8, lx + w * 0.15, h * 0.4, w * 0.72 * sizeScale);
      g.addColorStop(0, tHex);
      g.addColorStop(0.45, sHex);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.58 * amp;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    if (mode === 'laser') {
      ctx.globalCompositeOperation = 'screen';
      ctx.lineWidth = Math.max(2, w * 0.008 * sizeScale);
      for (let i = 0; i < 6; i++) {
        const sx = w * (0.1 + i * 0.16);
        const angle = Math.sin(animTime * 3.5 + i * 1.2) * w * 0.42;
        ctx.strokeStyle = i % 2 === 0 ? tHex : sHex;
        ctx.shadowColor = i % 2 === 0 ? tHex : sHex;
        ctx.shadowBlur = 14 * sizeScale;
        ctx.globalAlpha = 0.78 * amp;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(w / 2 + angle, h);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (mode === 'fire') {
      ctx.globalCompositeOperation = 'screen';
      const baseGlow = ctx.createLinearGradient(0, h, 0, h * 0.38);
      baseGlow.addColorStop(0, tHex);
      baseGlow.addColorStop(0.6, sHex);
      baseGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55 * amp;
      ctx.fillStyle = baseGlow;
      ctx.fillRect(0, h * 0.35, w, h * 0.65);

      for (let i = 0; i < 24; i++) {
        const px = ((i * 73 + animTime * 45) % w);
        const py = h - ((i * 41 + animTime * 180) % (h * 0.8));
        const r = Math.max(2, (3 + (i % 4) * 2) * (w / 540) * sizeScale);
        ctx.globalAlpha = 0.72 * amp;
        ctx.fillStyle = i % 2 === 0 ? '#FDE047' : tHex;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (mode === 'smoke') {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i++) {
        const sx = ((i * 0.25 + animTime * 0.08 * (i % 2 === 0 ? 1 : -1) + 2) % 1.2 - 0.1) * w;
        const sy = h * (0.28 + (i % 3) * 0.24);
        const rad = Math.max(w, h) * 0.42 * sizeScale;
        const g = ctx.createRadialGradient(sx, sy, rad * 0.08, sx, sy, rad);
        g.addColorStop(0, tHex);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.22 * amp;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      return;
    }

    if (mode === 'lightning') {
      const boltTrigger = Math.sin(animTime * 11) > -0.35;
      if (boltTrigger) {
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = '#FFFFFF';
        ctx.shadowColor = tHex;
        ctx.shadowBlur = 18 * sizeScale;
        ctx.lineWidth = Math.max(2, w * 0.006 * sizeScale);
        ctx.globalAlpha = 0.88 * amp;
        let bx = w * (0.3 + 0.4 * ((Math.sin(Math.floor(animTime * 6)) + 1) * 0.5));
        let by = 0;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (let s = 1; s <= 9; s++) {
          bx += Math.sin(s * 7.3 + Math.floor(animTime * 12)) * w * 0.08;
          by = (s / 9) * h;
          ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (mode === 'sparkle' || mode === 'particles') {
      ctx.globalCompositeOperation = 'screen';
      const count = mode === 'sparkle' ? 18 : 34;
      for (let i = 0; i < count; i++) {
        const seedX = Math.abs(Math.sin(i * 19.31)) * w;
        const seedY = ((Math.abs(Math.cos(i * 31.7)) * h - animTime * (mode === 'particles' ? 60 : 18)) % h + h) % h;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 4.5 + i * 2.1));
        ctx.globalAlpha = twinkle * 0.85 * amp;
        ctx.fillStyle = i % 2 === 0 ? tHex : sHex;
        const size = (4 + (i % 4) * 3) * (w / 540) * sizeScale;
        if (mode === 'sparkle') {
          ctx.beginPath();
          ctx.moveTo(seedX, seedY - size * 1.8);
          ctx.lineTo(seedX + size * 0.45, seedY - size * 0.45);
          ctx.lineTo(seedX + size * 1.8, seedY);
          ctx.lineTo(seedX + size * 0.45, seedY + size * 0.45);
          ctx.lineTo(seedX, seedY + size * 1.8);
          ctx.lineTo(seedX - size * 0.45, seedY + size * 0.45);
          ctx.lineTo(seedX - size * 1.8, seedY);
          ctx.lineTo(seedX - size * 0.45, seedY - size * 0.45);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(seedX, seedY, size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (mode === 'filmGrain') {
      ctx.fillStyle = `rgba(255,255,255,${(0.14 * amp).toFixed(3)})`;
      const specks = Math.round(280 * amp);
      for (let i = 0; i < specks; i++) {
        const gx = Math.abs((Math.sin(i * 12.9898 + animTime * 43) * 43758.5453) % 1) * w;
        const gy = Math.abs((Math.sin(i * 78.233 + animTime * 31) * 43758.5453) % 1) * h;
        ctx.fillRect(gx, gy, 2, 2);
      }
      ctx.restore();
      return;
    }

    if (mode === 'speedLines') {
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = tHex;
      const lines = 28;
      for (let i = 0; i < lines; i++) {
        const ang = (i / lines) * Math.PI * 2 + Math.floor(animTime * 16) * 0.17;
        const rIn = Math.min(w, h) * (0.28 + (i % 3) * 0.05);
        const rOut = Math.max(w, h) * 0.85;
        ctx.lineWidth = Math.max(1.5, (1 + (i % 3)) * (w / 480));
        ctx.globalAlpha = (0.35 + (i % 2) * 0.35) * amp;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(ang) * rIn, h / 2 + Math.sin(ang) * rIn);
        ctx.lineTo(w / 2 + Math.cos(ang) * rOut, h / 2 + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (mode === 'aiBackground') {
      // AI Foreground Subject Isolation: keep sharp center portrait ellipse while blurring/glowing backdrop
      const snap = this.getSnapshot(ctx, w, h);
      ctx.save();
      ctx.filter = `blur(${Math.round(18 * amp)}px) brightness(0.76)`;
      ctx.drawImage(snap, 0, 0, w, h);
      ctx.restore();

      if (preset.variant === 1 || preset.variant === 3) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const aura = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.14, w / 2, h * 0.45, Math.max(w, h) * 0.65);
        aura.addColorStop(0, tHex);
        aura.addColorStop(0.55, sHex);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.48 * amp;
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Soft feathered foreground subject cutout
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.5, w * 0.31, h * 0.42, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(snap, 0, 0, w, h);
      ctx.restore();
      ctx.restore();
      return;
    }

    if (
      mode === 'rotate3d' ||
      mode === 'flip3d' ||
      mode === 'perspective3d' ||
      mode === 'cameraMove3d' ||
      mode === 'object3d' ||
      mode === 'shake3d'
    ) {
      const snap = this.getSnapshot(ctx, w, h);
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, w, h);

      let yaw = 0;
      let pitch = 0;
      let zoom = 1;
      let panX = 0;
      let panY = 0;

      if (mode === 'rotate3d') {
        yaw = Math.sin(animTime * 2.2) * 0.65 * amp;
        pitch = Math.cos(animTime * 1.6) * 0.14 * amp;
        zoom = 1 + 0.08 * amp;
      } else if (mode === 'flip3d') {
        yaw = (animTime * 2.6 * amp) % (Math.PI * 2);
        zoom = 0.92 + 0.1 * Math.abs(Math.cos(yaw));
      } else if (mode === 'perspective3d') {
        yaw = 0.48 * amp;
        pitch = 0.18 * amp;
        zoom = 1.06;
      } else if (mode === 'cameraMove3d') {
        yaw = Math.sin(animTime * 1.7) * 0.28 * amp;
        panX = Math.sin(animTime * 1.7) * w * 0.04 * amp;
        panY = Math.cos(animTime * 1.2) * h * 0.025 * amp;
        zoom = 1.12 + 0.08 * Math.sin(animTime * 2.1) * amp;
      } else if (mode === 'object3d') {
        yaw = Math.sin(animTime * 2.5) * 0.35 * amp;
        panY = Math.sin(animTime * 3.0) * h * 0.03 * amp;
        zoom = 0.94 + 0.06 * amp;
      } else if (mode === 'shake3d') {
        yaw = Math.sin(animTime * 24) * 0.24 * amp;
        pitch = Math.cos(animTime * 19) * 0.12 * amp;
        panX = Math.sin(animTime * 31) * w * 0.022 * amp;
        panY = Math.cos(animTime * 27) * h * 0.02 * amp;
        zoom = 1.14 * (1 + 0.05 * amp);
      }

      const cosY = Math.cos(yaw);
      const scaleX = (Math.abs(cosY) < 0.08 ? (cosY >= 0 ? 0.08 : -0.08) : cosY) * zoom;
      const scaleY = zoom * (1 - Math.abs(pitch) * 0.25);

      // Perspective scanline keystone slices for genuine 3D foreshortening
      const slices = 20;
      const sliceW = w / slices;
      const drawSliceW = Math.abs(sliceW * scaleX);
      for (let i = 0; i < slices; i++) {
        const u = (i + 0.5) / slices - 0.5;
        const perspY = 1 + u * Math.sin(yaw) * 0.32 * amp;
        const srcX = i * sliceW;
        const dstX = w / 2 + panX + (srcX - w / 2) * scaleX;
        const dstH = h * scaleY * perspY;
        const dstY = h / 2 + panY - dstH / 2 + pitch * u * h * 0.12;
        ctx.drawImage(
          snap,
          srcX,
          0,
          sliceW + 0.5,
          h,
          dstX,
          dstY,
          Math.max(1, drawSliceW + 0.75),
          dstH
        );
      }

      if (mode === 'object3d' || mode === 'perspective3d') {
        ctx.strokeStyle = tHex;
        ctx.globalAlpha = 0.45 * amp;
        ctx.lineWidth = Math.max(2, w * 0.004);
        ctx.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
      }
      ctx.restore();
      return;
    }

    if (mode === 'depth3d' || mode === 'parallax3d') {
      const snap = this.getSnapshot(ctx, w, h);
      const shiftX = mode === 'parallax3d' ? Math.sin(animTime * 2.2) * w * 0.045 * amp : 0;
      const shiftY = mode === 'parallax3d' ? Math.cos(animTime * 1.7) * h * 0.02 * amp : 0;

      // Background Z-plane: blurred + opposite parallax motion
      ctx.save();
      ctx.filter = `blur(${Math.round((mode === 'depth3d' ? 14 : 6) * amp)}px) brightness(0.84)`;
      ctx.drawImage(snap, -shiftX * 0.7 - w * 0.04, -shiftY * 0.7 - h * 0.04, w * 1.08, h * 1.08);
      ctx.restore();

      // Foreground Z-plane: elevated crisp cutout pop
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.ellipse(w / 2 + shiftX * 0.6, h * 0.5 + shiftY * 0.6, w * 0.34, h * 0.43, 0, 0, Math.PI * 2);
      ctx.clip();
      const pop = 1 + 0.09 * amp;
      ctx.drawImage(
        snap,
        w / 2 + shiftX * 0.85 - (w * pop) / 2,
        h / 2 + shiftY * 0.85 - (h * pop) / 2,
        w * pop,
        h * pop
      );
      ctx.restore();
      ctx.restore();
      return;
    }

    if (mode === 'freezeHold') {
      ctx.fillStyle = `rgba(255,255,255,${(0.22 * amp).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = tHex;
      ctx.lineWidth = Math.max(4, w * 0.01 * amp);
      ctx.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
      ctx.restore();
      return;
    }

    // Optional standalone blur/glow overlay if needed
    if (blurRadius > 0.5) {
      const snap = this.getSnapshot(ctx, w, h);
      ctx.filter = `blur(${blurRadius.toFixed(1)}px)`;
      ctx.drawImage(snap, 0, 0, w, h);
      ctx.filter = 'none';
    }
    if (glowIntensity > 2) {
      const snap = this.getSnapshot(ctx, w, h);
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(1, (glowIntensity / 150) * 0.65);
      ctx.filter = 'blur(12px)';
      ctx.drawImage(snap, 0, 0, w, h);
    }

    ctx.restore();
  }

  public applyEffectToCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    preset: StudioEffectPreset,
    intensity: number,
    speed: number,
    blurRadius: number,
    glowIntensity: number,
    localTime: number,
    opacity = 100,
    sizeScale = 1
  ) {
    const opAlpha = Math.max(0, Math.min(1, opacity / 100));
    if (opAlpha <= 0.005) return;
    const sScale = Math.max(0.2, Math.min(2.2, sizeScale || 1));
    const amp = Math.max(0, Math.min(1.6, (intensity / 100) * preset.strengthMult * (0.65 + 0.35 * sScale)));
    const scaledBlur = blurRadius * sScale;
    if (amp <= 0.005 && scaledBlur <= 0.5 && glowIntensity <= 1) return;
    const animTime = localTime * Math.max(0.2, speed || preset.speedDefault);

    const needsOpacityBlend = opAlpha < 0.995;
    const preCanvas = needsOpacityBlend ? this.captureBuffer('pre', ctx, w, h) : null;

    const finalizeOpacity = () => {
      if (!preCanvas) return;
      const postCanvas = this.captureBuffer('post', ctx, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'copy';
      ctx.globalAlpha = 1;
      ctx.drawImage(preCanvas, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = opAlpha;
      ctx.drawImage(postCanvas, 0, 0, w, h);
      ctx.restore();
    };

    const shaderMode = SHADER_MODE_MAP[preset.engineMode];
    if (shaderMode && this.ensureContext() && this.gl && this.glCanvas && this.program && this.texture) {
      const gl = this.gl;
      if (this.glCanvas.width !== w || this.glCanvas.height !== h) {
        this.glCanvas.width = w;
        this.glCanvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);

      const [r1, g1, b1] = hexToRgbNorm(preset.tintHex);
      const [r2, g2, b2] = hexToRgbNorm(preset.secondaryHex);

      gl.uniform1i(gl.getUniformLocation(this.program, 'u_tex'), 0);
      gl.uniform2f(gl.getUniformLocation(this.program, 'u_texel'), (1 / Math.max(1, w)) * sScale, (1 / Math.max(1, h)) * sScale);
      gl.uniform1i(gl.getUniformLocation(this.program, 'u_mode'), shaderMode);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_amp'), amp);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_time'), animTime);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_variant'), preset.variant);
      gl.uniform3f(gl.getUniformLocation(this.program, 'u_tint'), r1, g1, b1);
      gl.uniform3f(gl.getUniformLocation(this.program, 'u_sec'), r2, g2, b2);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_blur'), scaledBlur);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_glow'), glowIntensity / 100);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      ctx.save();
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(this.glCanvas, 0, 0, w, h);
      ctx.restore();

      if (scaledBlur > 0.5) {
        const snap = this.getSnapshot(ctx, w, h);
        ctx.save();
        ctx.filter = `blur(${scaledBlur.toFixed(1)}px)`;
        ctx.drawImage(snap, 0, 0, w, h);
        ctx.restore();
      }
      finalizeOpacity();
      return;
    }

    // Either procedural animated mode OR Canvas2D fallback when WebGL isn't available
    if (shaderMode && !this.supported) {
      const snap = this.getSnapshot(ctx, w, h);
      ctx.save();
      if (shaderMode === 7 || shaderMode === 8 || shaderMode === 5 || shaderMode === 6 || shaderMode === 25) {
        ctx.filter = `blur(${Math.max(1, 8 * amp + scaledBlur).toFixed(1)}px)`;
        ctx.drawImage(snap, 0, 0, w, h);
      } else if (shaderMode === 15) {
        ctx.filter = `invert(${Math.round(amp * 100)}%)`;
        ctx.drawImage(snap, 0, 0, w, h);
      } else if (shaderMode === 18 || shaderMode === 19) {
        ctx.filter = `sepia(${(0.6 * amp).toFixed(2)}) contrast(${(1 + 0.12 * amp).toFixed(2)})`;
        ctx.drawImage(snap, 0, 0, w, h);
      } else if (shaderMode === 12) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w / 2, h);
        ctx.clip();
        ctx.drawImage(snap, 0, 0, w, h);
        ctx.restore();
        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.beginPath();
        ctx.rect(0, 0, w / 2, h);
        ctx.clip();
        ctx.drawImage(snap, 0, 0, w, h);
        ctx.restore();
      } else {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.35 * amp;
        ctx.fillStyle = preset.tintHex;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      finalizeOpacity();
      return;
    }

    this.renderProceduralOverlay(ctx, w, h, preset, amp, animTime, scaledBlur, glowIntensity, sScale);
    finalizeOpacity();
  }

  private getDefaultThumbSample(): HTMLCanvasElement {
    if (this.defaultThumbSample) return this.defaultThumbSample;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 80;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, 128, 80);
    bg.addColorStop(0, '#0F172A');
    bg.addColorStop(0.55, '#312E81');
    bg.addColorStop(1, '#7C3AED');
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 80);

    // Bright graphic silhouette + sunset rim so glow, sketch, glitch & blur thumbnails look crisp & unmistakable
    const sun = g.createRadialGradient(92, 24, 2, 92, 24, 24);
    sun.addColorStop(0, '#FEF08A');
    sun.addColorStop(0.5, '#F97316');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sun;
    g.beginPath();
    g.arc(92, 24, 24, 0, Math.PI * 2);
    g.fill();

    // Subject silhouette + mountain horizon
    g.fillStyle = '#09090B';
    g.beginPath();
    g.moveTo(0, 80);
    g.lineTo(0, 56);
    g.lineTo(36, 42);
    g.lineTo(68, 58);
    g.lineTo(100, 38);
    g.lineTo(128, 52);
    g.lineTo(128, 80);
    g.closePath();
    g.fill();

    g.fillStyle = '#E2E8F0';
    g.beginPath();
    g.arc(54, 34, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#38BDF8';
    g.fillRect(42, 46, 24, 24);

    this.defaultThumbSample = c;
    return c;
  }

  public generateLiveThumbnail(preset: StudioEffectPreset): string {
    const sigKey = `${preset.engineMode}|${preset.tintHex}|${preset.secondaryHex}|${Math.round(preset.strengthMult * 10)}|${Math.round(preset.variant * 10)}`;
    const cached = this.thumbCache.get(sigKey) || this.thumbCache.get(preset.id);
    if (cached) return cached;

    const sample = this.getDefaultThumbSample();
    const out = document.createElement('canvas');
    out.width = sample.width;
    out.height = sample.height;
    const octx = out.getContext('2d')!;
    octx.drawImage(sample, 0, 0);

    this.applyEffectToCanvas(octx, out.width, out.height, preset, 85, preset.speedDefault, 0, 0, 0.72);
    const dataUrl = out.toDataURL('image/jpeg', 0.76);
    if (this.thumbCache.size > 320) {
      const oldest = this.thumbCache.keys().next().value;
      if (oldest) this.thumbCache.delete(oldest);
    }
    this.thumbCache.set(sigKey, dataUrl);
    return dataUrl;
  }
}

export const gpuEffectsEngine = new GpuEffectsEngine();
