import { GlowConfig } from '../types/editor';

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '00e5cc', 16);
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function hslToRgbNorm(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m];
}

export function computeAnimatedGlowParams(glow: GlowConfig, timeSec: number) {
  const spd = Math.max(0.2, glow.speed || 1);
  let mult = 1;
  let colorRgb = hexToRgbNorm(glow.color || '#00E5CC');

  if (glow.presetId === 'rgb-glow' || glow.presetId === 'animated-glow' || glow.animation === 'rgbCycle') {
    const hue = (timeSec * 120 * spd) % 360;
    colorRgb = hslToRgbNorm(hue, 0.95, 0.58);
  }

  switch (glow.animation) {
    case 'pulse':
      mult = 0.55 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * spd));
      break;
    case 'breathe':
      mult = 0.45 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * Math.PI * spd), 1.6);
      break;
    case 'strobe':
      mult = Math.sin(timeSec * Math.PI * 6 * spd) > 0.15 ? 1.45 : 0.2;
      break;
    case 'flicker': {
      const f = Math.sin(timeSec * 37 * spd) * Math.cos(timeSec * 23 * spd);
      mult = f > -0.3 ? 1.05 : 0.45;
      break;
    }
    default:
      if (glow.presetId === 'pulse-glow') {
        mult = 0.55 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * spd));
      } else if (glow.presetId === 'animated-glow') {
        mult = 0.65 + 0.48 * Math.sin(timeSec * Math.PI * 1.6 * spd);
      } else if (glow.presetId === 'soft-glow') {
        mult = 0.85;
      }
      break;
  }

  if (glow.presetId === 'flash-glow' && glow.animation === 'none') {
    mult = 0.75 + 0.55 * Math.pow(Math.max(0, Math.sin(timeSec * Math.PI * 2.5 * spd)), 4);
  }

  return {
    intensity: (glow.intensity / 100) * mult,
    radius: Math.max(1, glow.radius),
    blurAmount: Math.max(0, glow.blurAmount),
    brightness: glow.brightness / 100,
    opacity: Math.max(0, Math.min(1, glow.opacity / 100)),
    colorRgb,
  };
}

class GpuGlowEngine {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private initialized = false;
  private supported = true;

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
        uniform vec3 u_glowColor;
        uniform float u_intensity;
        uniform float u_radius;
        uniform float u_blur;
        uniform float u_brightness;
        uniform float u_opacity;
        uniform int u_mode; // 0=standard bloom, 1=sobel neon outline, 2=inner glow, 3=laser/lens streak, 4=outer halo glow

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        void main() {
          vec4 base = texture2D(u_tex, v_uv);
          vec3 bloom = vec3(0.0);
          float alphaSum = 0.0;
          float stepScale = max(1.0, (u_radius + u_blur * 0.65) * 0.22);

          if (u_mode == 1) {
            // Sobel Neon Outline / Edge Glow
            vec3 tl = texture2D(u_tex, v_uv + vec2(-1.0, -1.0) * u_texel * 2.0).rgb;
            vec3 tr = texture2D(u_tex, v_uv + vec2( 1.0, -1.0) * u_texel * 2.0).rgb;
            vec3 bl = texture2D(u_tex, v_uv + vec2(-1.0,  1.0) * u_texel * 2.0).rgb;
            vec3 br = texture2D(u_tex, v_uv + vec2( 1.0,  1.0) * u_texel * 2.0).rgb;
            float gx = luma(tr + br) - luma(tl + bl);
            float gy = luma(bl + br) - luma(tl + tr);
            float edge = clamp(sqrt(gx * gx + gy * gy) * 2.5, 0.0, 1.0);
            bloom = u_glowColor * edge * 1.45;
          } else if (u_mode == 3) {
            // Anamorphic Lens / Laser horizontal streak + radial bloom
            for (int i = -6; i <= 6; i++) {
              float fi = float(i);
              float w = 1.0 - abs(fi) / 7.0;
              vec2 offH = vec2(fi * stepScale * 2.2, 0.0) * u_texel;
              vec2 offV = vec2(0.0, fi * stepScale * 0.7) * u_texel;
              vec4 s1 = texture2D(u_tex, clamp(v_uv + offH, 0.0, 1.0));
              vec4 s2 = texture2D(u_tex, clamp(v_uv + offV, 0.0, 1.0));
              float b1 = max(0.0, luma(s1.rgb) - 0.35);
              float b2 = max(0.0, luma(s2.rgb) - 0.45);
              bloom += (s1.rgb * 0.35 + u_glowColor * 0.65) * (b1 + b2) * w * 0.14;
            }
          } else if (u_mode == 4) {
            // Outer Halo Glow radiating around alpha perimeter and frame edges
            for (int i = 0; i < 12; i++) {
              float ang = float(i) * 0.52359877;
              vec2 dir = vec2(cos(ang), sin(ang));
              vec4 s1 = texture2D(u_tex, clamp(v_uv + dir * stepScale * 1.4 * u_texel, 0.0, 1.0));
              vec4 s2 = texture2D(u_tex, clamp(v_uv + dir * stepScale * 2.8 * u_texel, 0.0, 1.0));
              alphaSum += (s1.a + s2.a) * 0.06;
              bloom += u_glowColor * (s1.a * 0.075 + s2.a * 0.045);
            }
            float edgeDist = min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y));
            float outerFrameHalo = smoothstep(0.14, 0.0, edgeDist);
            bloom += u_glowColor * outerFrameHalo * 0.42;
          } else {
            // 12-tap circular Gaussian + outer alpha halo
            for (int i = 0; i < 12; i++) {
              float ang = float(i) * 0.52359877;
              vec2 dir = vec2(cos(ang), sin(ang));
              vec4 s1 = texture2D(u_tex, clamp(v_uv + dir * stepScale * u_texel, 0.0, 1.0));
              vec4 s2 = texture2D(u_tex, clamp(v_uv + dir * stepScale * 2.1 * u_texel, 0.0, 1.0));
              float lum1 = luma(s1.rgb);
              float lum2 = luma(s2.rgb);
              float thresh1 = smoothstep(0.25, 0.95, lum1) * s1.a;
              float thresh2 = smoothstep(0.25, 0.95, lum2) * s2.a;
              bloom += mix(u_glowColor, s1.rgb, 0.32) * (thresh1 + thresh2 * 0.65) * 0.11;
              alphaSum += (s1.a + s2.a) * 0.042;
            }
            if (u_mode == 2) {
              // Inner glow rim
              float edgeDist = min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y));
              float innerMask = smoothstep(0.22, 0.0, edgeDist);
              bloom += u_glowColor * innerMask * 0.6;
            }
          }

          vec3 glowLayer = bloom * u_intensity * u_opacity;
          vec3 lit = base.rgb * (1.0 + u_brightness * 0.45) + glowLayer;
          float outAlpha = max(base.a, clamp(alphaSum * u_intensity * u_opacity, 0.0, 1.0));
          gl_FragColor = vec4(clamp(lit, 0.0, 1.0), outAlpha);
        }
      `;

      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type)!;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile error');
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
        throw new Error('Program link error');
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

      this.canvas = canvas;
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

  public isGpuAvailable(): boolean {
    return this.ensureContext();
  }

  public applyGlow(
    sourceCanvas: HTMLCanvasElement,
    glow: GlowConfig,
    timeSec: number
  ): HTMLCanvasElement {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const params = computeAnimatedGlowParams(glow, timeSec);

    if (this.ensureContext() && this.gl && this.canvas && this.program && this.texture) {
      const gl = this.gl;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.useProgram(this.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);

      let mode = 0;
      if (glow.presetId === 'neon-outline' || glow.presetId === 'edge-glow') mode = 1;
      else if (glow.presetId === 'inner-glow') mode = 2;
      else if (glow.presetId === 'laser-glow' || glow.presetId === 'lens-glow') mode = 3;
      else if (glow.presetId === 'outer-glow') mode = 4;

      gl.uniform1i(gl.getUniformLocation(this.program, 'u_tex'), 0);
      gl.uniform2f(gl.getUniformLocation(this.program, 'u_texel'), 1 / Math.max(1, w), 1 / Math.max(1, h));
      gl.uniform3f(
        gl.getUniformLocation(this.program, 'u_glowColor'),
        params.colorRgb[0],
        params.colorRgb[1],
        params.colorRgb[2]
      );
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_intensity'), params.intensity);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_radius'), params.radius);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_blur'), params.blurAmount);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_brightness'), params.brightness);
      gl.uniform1f(gl.getUniformLocation(this.program, 'u_opacity'), params.opacity);
      gl.uniform1i(gl.getUniformLocation(this.program, 'u_mode'), mode);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return this.canvas;
    }

    // 2D Canvas fallback
    const fallback = document.createElement('canvas');
    fallback.width = w;
    fallback.height = h;
    const ctx = fallback.getContext('2d')!;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, params.intensity * 0.55 * params.opacity);
    ctx.filter = `blur(${Math.round(params.blurAmount + params.radius * 0.35)}px) brightness(${1 + params.brightness})`;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.restore();
    return fallback;
  }
}

export const gpuGlowEngine = new GpuGlowEngine();
