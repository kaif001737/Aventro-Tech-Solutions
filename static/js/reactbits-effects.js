/* ==========================================================================
   AVENTRO TECH SOLUTIONS — REACT BITS VANILLA JS IMPLEMENTATIONS
   Includes: GhostFibers, DepthCarousel, SpecularButton, FolderCards, Dock, InfiniteMenu
   ========================================================================== */
(function () {
  'use strict';

  /* ========================================================================
     1. GHOSTFIBERS (WebGL2 — Hero Pre-Expand Ivory Surround Effect)
     ======================================================================== */
  window.initGhostFibers = function initGhostFibers(container, options = {}) {
    if (!container) return null;
    const canvas = container.querySelector('.ghost-fibers-canvas');
    if (!canvas) return null;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    });
    if (!gl) return null;

    const MAX_RENDER_DIM = 2000;
    const BLOOM_LEVELS = 5;
    const INTRO_SECONDS = 2.6;
    const CAMERA = 7.5;
    const FOV = 0.56;
    const RIBBON_LENGTH = 24;
    const HOVER_EFFECTS = { focus: 0, part: 1, none: 2 };
    const FIBER_STYLES = { dots: 0, dashes: 0.45, lines: 1 };
    const GRADIENTS = { depth: 0, along: 1, across: 2 };
    const RIBBON_TINT = [0, 0.75, 0.35];
    const PLACEMENTS = [
      [0, 0, 0, 0],
      [1.9, -4.6, -0.08, 2.4],
      [-1.05, 2.0, 0.12, 4.1]
    ];
    const RIBBON_GAIN = [1, 0.5, 0.55];
    const DEG = Math.PI / 180;
    const FOCAL = 1 / (2 * Math.tan(FOV / 2));

    const HEADER = `#version 300 es
precision highp float;
`;

    const SHAPE = `
uniform float uTime;
uniform float uTwist;
uniform float uRoll;
uniform float uWaves;
uniform float uWidth;
uniform float uRibbon;
uniform mat3 uOrient;
uniform float uScale;
uniform vec4 uPlace;
uniform float uVolume;

float hash11(float n) {
  return fract(sin(n * 91.3458) * 47453.5453);
}

vec3 centerLocal(float s) {
  float t = uTime;
  float ph = uPlace.w;
  float x = s * ${RIBBON_LENGTH.toFixed(1)};
  float y = uWaves * (0.52 * sin(x * 0.43 + t * 0.31 + ph) + 0.26 * sin(x * 0.79 - t * 0.23 + 1.3 + ph * 0.7)) + uPlace.x + x * uPlace.z;
  float z = uWaves * 0.65 * sin(x * 0.33 + t * 0.19 + 0.7 + ph * 1.3) + uPlace.y;
  return vec3(x, y, z);
}

float twistAt(float s, float layer) {
  float x = s * ${RIBBON_LENGTH.toFixed(1)};
  return uTwist * 0.483 * x + uRoll + uPlace.w * 0.6 + layer * uVolume * 0.42 + 0.5 * sin(x * 0.26 + uTime * 0.27 + uPlace.w);
}

vec3 ribbonPoint(float s, float v, float n, float layer, out vec3 normal) {
  vec3 c0 = centerLocal(s);
  vec3 c1 = centerLocal(s + 0.004);
  vec3 tangent = normalize(c1 - c0);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 n0 = normalize(up - tangent * dot(up, tangent));
  vec3 b0 = cross(tangent, n0);
  float th = twistAt(s, layer);
  vec3 across = cos(th) * n0 + sin(th) * b0;
  vec3 sheet = -sin(th) * n0 + cos(th) * b0;
  float halfWidth = uWidth * (0.78 + 0.22 * cos(s * 3.14159));
  vec3 local = c0 + across * v * halfWidth + sheet * (n + layer * uVolume * 0.16) * halfWidth;
  normal = uOrient * sheet;
  return uOrient * (local * uScale);
}
`;

    const DOT_VERTEX = `${HEADER}
${SHAPE}
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform vec2 uViewport;
uniform float uDpr;
uniform float uFibers;
uniform float uDots;
uniform float uFlow;
uniform float uSize;
uniform float uFocus;
uniform float uDof;
uniform float uMaxCoc;
uniform float uFocal;
uniform float uIntro;
uniform vec4 uPulse;
uniform vec4 uHover;
uniform float uPart;
uniform float uDotLength;
uniform float uSparkle;
uniform float uDepthSpread;
uniform float uGain;
uniform float uTips;
uniform float uTint;
uniform float uGradient;
uniform float uFold;

out vec2 vLocal;
out float vRadius;
out float vSegment;
out vec3 vLight;
out float vTint;

vec3 project(vec3 world, out float depth) {
  vec4 clip = uViewProj * vec4(world, 1.0);
  depth = clip.w;
  vec2 ndc = clip.xy / clip.w;
  return vec3((ndc * 0.5 + 0.5) * uViewport, clip.w);
}

vec2 part(vec2 px) {
  if (uPart <= 0.0 || uHover.w <= 0.0) return px;
  vec2 away = px - uHover.xy;
  float dist = length(away);
  float radius = uHover.z;
  float push = uPart * uHover.w * radius * 0.55 * exp(-dist * dist / (radius * radius));
  return px + away / max(dist, 1e-3) * push * smoothstep(0.0, radius * 0.25, dist);
}

void main() {
  int perFiber = int(uDots);
  int fiber = gl_InstanceID / perFiber;
  int bead = gl_InstanceID - fiber * perFiber;
  float fi = float(fiber);
  float fk = float(bead);

  float seed = hash11(fi * 1.731 + uRibbon * 17.0);
  float s = fract((fk + uFlow + seed * uDots) / uDots) - 0.5;
  float sNext = s + 1.0 / uDots;
  float layer = mod(fi, 3.0) - 1.0;
  float slot = floor(fi / 3.0);
  float perLayer = max(floor(uFibers / 3.0), 1.0);
  float v = ((slot + 0.5) / perLayer) * 2.0 - 1.0 + (hash11(fi * 3.113 + 4.0) - 0.5) * (1.6 / perLayer) + layer * 0.12 / perLayer;
  float depthOffset = (hash11(fi * 7.919 + 2.0) - 0.5) * uDepthSpread * (0.35 + 6.0 * s * s);

  vec3 normal;
  vec3 world = ribbonPoint(s, v, depthOffset, layer, normal);
  vec3 nextNormal;
  vec3 nextWorld = ribbonPoint(sNext, v, depthOffset, layer, nextNormal);

  float depth;
  vec3 p0 = project(world, depth);
  float nextDepth;
  vec3 p1 = project(nextWorld, nextDepth);
  vec2 px = part(p0.xy);
  vec2 pxNext = part(p1.xy);

  float baseRadius = max(0.5 * uSize * uDpr * uFocal / max(depth, 0.1), 0.45);
  float coc = min(uDof * abs(1.0 - uFocus / max(depth, 0.1)) * uViewport.y * 0.035, uMaxCoc * uDpr);
  float radius = baseRadius + coc;
  float spill = max(10.0 * uDpr, baseRadius);
  float energy = pow(baseRadius / min(radius, spill), 1.25) * pow(min(1.0, spill / radius), 2.0);

  vec3 toEye = normalize(uEye - world);
  float facing = abs(dot(normalize(normal), toEye));
  float focalPx = uViewport.y * ${FOCAL.toFixed(5)} / max(depth, 0.1);
  float widthPx = 2.0 * uWidth * uScale * focalPx;
  float stack = (widthPx * facing + 2.0 * baseRadius) / (widthPx + 2.0 * baseRadius);
  float spacingFace = length(nextWorld - world) * focalPx;
  float trail = (length(p1.xy - p0.xy) + 2.0 * baseRadius) / (spacingFace + 2.0 * baseRadius);
  float crowd = sqrt(clamp(stack * trail, 0.002, 1.0));
  float fold = pow(1.0 - facing, 6.0) * uFold;
  float endFade = smoothstep(0.5, 0.4, abs(s)) * smoothstep(1.6, 4.2, depth);
  float tipEnd = mix(0.6, 0.06 + 0.26 * hash11(fi * 9.137 + uPlace.w * 3.0), uTips);
  float tip = exp(-pow((s - tipEnd) / 0.0065, 2.0)) * uTips;
  endFade *= smoothstep(tipEnd + 0.003, tipEnd - 0.001, s);
  float appear = smoothstep(0.0, 0.12, uIntro * 1.3 - (s + 0.5) - seed * 0.12);
  float twinklePhase = hash11(fi * 13.7 + fk * 0.917 + uRibbon * 3.0);
  float twinkle = pow(max(sin(uTime * (1.2 + 2.6 * twinklePhase) * 3.0 + twinklePhase * 61.0), 0.0), 36.0) * uSparkle * (1.0 - 0.85 * uDotLength);
  float pulseGap = abs(s - uPulse.x) - uPulse.y * 0.42;
  float pulse = uPulse.z * exp(-pulseGap * pulseGap / 0.0018) * (abs(uPulse.w - uRibbon) < 0.5 ? 1.0 : 0.35);
  float strength = mix(0.45, 1.0, hash11(fi * 5.37 + 1.0)) * mix(1.0, 0.72, abs(layer) * uVolume);
  float intensity = energy * crowd * strength * endFade * appear * 0.8 * uGain * (1.0 + fold * 7.0 + twinkle * 5.0 + pulse * 4.0 + tip * 7.0);
  float highlight = clamp(fold * 0.55 + twinkle + pulse + tip, 0.0, 1.0);

  vec2 segment = (pxNext - px) * uDotLength;
  float segmentLength = length(segment);
  intensity *= mix(1.0, (2.0 * radius) / (segmentLength + 2.0 * radius) * 1.6, uDotLength);
  vec2 axis = segmentLength > 1e-3 ? segment / segmentLength : vec2(1.0, 0.0);
  vec2 perp = vec2(-axis.y, axis.x);
  vec2 corner = vec2(gl_VertexID == 1 || gl_VertexID == 3 ? 1.0 : 0.0, gl_VertexID >= 2 ? 1.0 : 0.0);
  float along = mix(-radius, segmentLength + radius, corner.x);
  float across = mix(-radius, radius, corner.y);
  vec2 position = px + axis * along + perp * across;

  vLocal = vec2(along, across);
  vRadius = radius;
  vSegment = segmentLength;
  vLight = vec3(intensity, highlight, coc / max(radius, 1e-3));
  float depthTint = clamp(uTint + smoothstep(uFocus, uFocus + 5.0, depth) * 0.5, 0.0, 1.0);
  vTint = uGradient < 0.5 ? depthTint : uGradient < 1.5 ? smoothstep(-0.42, 0.42, s) : clamp(v * 0.5 + 0.5, 0.0, 1.0);
  if (intensity < 0.0005) position = vec2(-1e4);
  gl_Position = vec4(position / uViewport * 2.0 - 1.0, 0.0, 1.0);
}`;

    const DUST_VERTEX = `${HEADER}
uniform mat4 uViewProj;
uniform vec2 uViewport;
uniform float uDpr;
uniform float uTime;
uniform float uSize;
uniform float uFocus;
uniform float uDof;
uniform float uMaxCoc;
uniform float uFocal;
uniform float uIntro;
uniform float uSparkle;
uniform float uScale;
uniform float uGradient;
uniform float uGain;

out vec2 vLocal;
out float vRadius;
out float vSegment;
out vec3 vLight;
out float vTint;

float hash11(float n) {
  return fract(sin(n * 91.3458) * 47453.5453);
}

void main() {
  float id = float(gl_InstanceID);
  vec3 seed = vec3(hash11(id * 1.37 + 0.3), hash11(id * 2.91 + 1.7), hash11(id * 4.17 + 2.9));
  vec3 box = vec3(9.0, 5.4, 6.0);
  vec3 p = (seed - 0.5) * box;
  p.z -= 0.6;
  p += 0.18 * vec3(sin(uTime * 0.21 + seed.x * 40.0), sin(uTime * 0.17 + seed.y * 40.0), sin(uTime * 0.13 + seed.z * 40.0));
  p *= mix(1.0, uScale, 0.5);
  vec4 clip = uViewProj * vec4(p, 1.0);
  float depth = clip.w;
  vec2 px = (clip.xy / clip.w * 0.5 + 0.5) * uViewport;
  float size = uSize * mix(0.5, 1.4, hash11(id * 7.7));
  float baseRadius = max(0.5 * size * uDpr * uFocal / max(depth, 0.1), 0.45);
  float coc = min(uDof * abs(1.0 - uFocus / max(depth, 0.1)) * uViewport.y * 0.035, uMaxCoc * uDpr * 1.6);
  float radius = baseRadius + coc;
  float spill = max(10.0 * uDpr, baseRadius);
  float energy = pow(baseRadius / min(radius, spill), 0.9) * pow(min(1.0, spill / radius), 2.0);
  float twinkle = pow(max(sin(uTime * (0.8 + 1.6 * seed.y) * 2.0 + seed.z * 50.0), 0.0), 8.0);
  float intensity = energy * (0.35 + 0.65 * twinkle) * mix(0.4, 1.0, seed.x) * smoothstep(0.3, 1.0, uIntro) * (depth > 0.2 ? 1.0 : 0.0);
  vec2 corner = vec2(gl_VertexID == 1 || gl_VertexID == 3 ? 1.0 : 0.0, gl_VertexID >= 2 ? 1.0 : 0.0) * 2.0 - 1.0;
  vec2 position = px + corner * radius;
  vLocal = corner * radius;
  vRadius = radius;
  vSegment = 0.0;
  vLight = vec3(intensity * 0.8 * uGain, 0.3 + 0.6 * twinkle * uSparkle, coc / max(radius, 1e-3));
  vTint = uGradient < 0.5 ? 0.45 + 0.55 * seed.y : seed.y;
  gl_Position = vec4(position / uViewport * 2.0 - 1.0, 0.0, 1.0);
}`;

    const DOT_FRAGMENT = `${HEADER}
uniform vec3 uGlowColor;
uniform vec3 uLineColor;
uniform vec3 uSecondaryColor;
in vec2 vLocal;
in float vRadius;
in float vSegment;
in vec3 vLight;
in float vTint;
out vec4 outColor;
void main() {
  float along = clamp(vLocal.x, 0.0, vSegment);
  float d = length(vec2(vLocal.x - along, vLocal.y));
  float rho = d / max(vRadius, 1e-3);
  if (rho > 1.0) discard;
  float soft = clamp(2.6 / max(vRadius, 1e-3), 0.14, 1.0);
  float disk = 1.0 - smoothstep(1.0 - soft, 1.0, rho);
  float bokeh = disk * (0.94 + 0.08 * smoothstep(0.55, 0.95, rho));
  float core = exp(-rho * rho * 3.2);
  float shape = mix(core, bokeh, smoothstep(0.25, 0.7, vLight.z));
  vec3 color = mix(mix(uGlowColor, uSecondaryColor, vTint), uLineColor, vLight.y);
  outColor = vec4(color * shape * vLight.x, shape * vLight.x);
}`;

    const FULLSCREEN = `${HEADER}
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

    const BRIGHT_FRAGMENT = `${HEADER}
uniform sampler2D uSource;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
vec3 pick(vec2 uv) {
  vec3 c = texture(uSource, uv).rgb;
  float peak = max(max(c.r, c.g), c.b);
  return c * smoothstep(0.35, 1.2, peak);
}
void main() {
  vec2 o = uTexel;
  vec3 c = pick(vUv + vec2(-o.x, -o.y)) + pick(vUv + vec2(o.x, -o.y)) + pick(vUv + vec2(-o.x, o.y)) + pick(vUv + vec2(o.x, o.y));
  outColor = vec4(c * 0.25, 1.0);
}`;

    const DOWN_FRAGMENT = `${HEADER}
uniform sampler2D uSource;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 o = uTexel;
  vec3 c = texture(uSource, vUv).rgb * 4.0;
  c += texture(uSource, vUv + vec2(-o.x, -o.y)).rgb;
  c += texture(uSource, vUv + vec2(o.x, -o.y)).rgb;
  c += texture(uSource, vUv + vec2(-o.x, o.y)).rgb;
  c += texture(uSource, vUv + vec2(o.x, o.y)).rgb;
  outColor = vec4(c / 8.0, 1.0);
}`;

    const UP_FRAGMENT = `${HEADER}
uniform sampler2D uSource;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 o = uTexel;
  vec3 c = texture(uSource, vUv + vec2(-o.x * 2.0, 0.0)).rgb;
  c += texture(uSource, vUv + vec2(-o.x, o.y)).rgb * 2.0;
  c += texture(uSource, vUv + vec2(0.0, o.y * 2.0)).rgb;
  c += texture(uSource, vUv + vec2(o.x, o.y)).rgb * 2.0;
  c += texture(uSource, vUv + vec2(o.x * 2.0, 0.0)).rgb;
  c += texture(uSource, vUv + vec2(o.x, -o.y)).rgb * 2.0;
  c += texture(uSource, vUv + vec2(0.0, -o.y * 2.0)).rgb;
  c += texture(uSource, vUv + vec2(-o.x, -o.y)).rgb * 2.0;
  outColor = vec4(c / 12.0, 1.0);
}`;

    const COMPOSITE_FRAGMENT = `${HEADER}
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uGlow;
uniform float uBrightness;
uniform float uLightMode;
uniform float uGrain;
uniform float uVignette;
uniform float uFrame;
uniform vec2 uView;
uniform float uDpr;
in vec2 vUv;
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float smoother(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

void main() {
  vec4 scene = texture(uScene, vUv);
  vec3 bloom = texture(uBloom, vUv).rgb;
  vec3 light = (scene.rgb + bloom * uGlow) * uBrightness;
  float reach = max(uVignette * 0.3, 1e-4);
  float mask = uVignette > 0.0 ? smoother(vUv.x / reach) * smoother((1.0 - vUv.x) / reach) * smoother(vUv.y / reach) * smoother((1.0 - vUv.y) / reach) : 1.0;
  vec2 cell = floor(vUv * uView / max(uDpr, 1.0));
  float grain = hash(cell + uFrame * 17.31) + hash(cell * 1.31 + uFrame * 3.7 + 9.1) - 1.0;
  if (uLightMode > 0.5) {
    float amount = scene.a * uBrightness;
    float ink = (1.0 - exp(-amount * 1.5)) * mask;
    ink = clamp(ink * (1.0 + grain * uGrain * 2.0), 0.0, 1.0);
    vec3 hue = clamp(scene.rgb / max(scene.a, 1e-4), 0.0, 1.0);
    vec3 tone = hue * mix(1.0, 0.72, clamp(amount * 0.35, 0.0, 1.0));
    outColor = vec4(tone * ink, ink);
    return;
  }
  vec3 color = (1.0 - exp(-light * 1.25)) * mask;
  float peak = max(color.r, max(color.g, color.b));
  color = max(color + grain * uGrain * (0.25 + 0.75 * sqrt(peak)), 0.0);
  outColor = vec4(color, max(color.r, max(color.g, color.b)));
}`;

    const SHAPE_UNIFORMS = [
      'uTime', 'uTwist', 'uRoll', 'uWaves', 'uWidth',
      'uRibbon', 'uOrient', 'uScale', 'uPlace', 'uVolume'
    ];
    const DOT_UNIFORMS = [
      ...SHAPE_UNIFORMS,
      'uViewProj', 'uEye', 'uViewport', 'uDpr', 'uFibers', 'uDots', 'uFlow',
      'uSize', 'uFocus', 'uDof', 'uMaxCoc', 'uFocal', 'uIntro', 'uPulse',
      'uHover', 'uPart', 'uDotLength', 'uSparkle', 'uDepthSpread', 'uGain',
      'uTips', 'uTint', 'uGradient', 'uFold', 'uGlowColor', 'uLineColor', 'uSecondaryColor'
    ];
    const DUST_UNIFORMS = [
      'uViewProj', 'uViewport', 'uDpr', 'uTime', 'uSize', 'uFocus', 'uDof',
      'uMaxCoc', 'uFocal', 'uIntro', 'uSparkle', 'uScale', 'uGradient',
      'uGain', 'uGlowColor', 'uLineColor', 'uSecondaryColor'
    ];
    const PASS_UNIFORMS = ['uSource', 'uTexel'];
    const COMPOSITE_UNIFORMS = [
      'uScene', 'uBloom', 'uGlow', 'uBrightness', 'uLightMode',
      'uGrain', 'uVignette', 'uFrame', 'uView', 'uDpr'
    ];

    const clampVal = (v, min, max) => Math.min(max, Math.max(min, v));

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };

    const link = (vertexSource, fragmentSource, names) => {
      const vertex = compile(gl.VERTEX_SHADER, vertexSource);
      const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
      const program = gl.createProgram();
      if (!vertex || !fragment || !program) return null;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const uniforms = {};
      for (const name of names) uniforms[name] = gl.getUniformLocation(program, name);
      return { program, uniforms };
    };

    const frustum = (fov, aspect, near, far) => {
      const f = 1 / Math.tan(fov / 2);
      const nf = 1 / (near - far);
      return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
    };

    const multiply = (a, b) => {
      const out = new Array(16);
      for (let col = 0; col < 4; col += 1) {
        for (let row = 0; row < 4; row += 1) {
          out[col * 4 + row] =
            a[row] * b[col * 4] +
            a[4 + row] * b[col * 4 + 1] +
            a[8 + row] * b[col * 4 + 2] +
            a[12 + row] * b[col * 4 + 3];
        }
      }
      return out;
    };

    const orientation = (yaw, pitch, roll) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
      const rx = [1, 0, 0, 0, cp, sp, 0, -sp, cp];
      const rz = [cr, sr, 0, -sr, cr, 0, 0, 0, 1];
      const mul = (a, b) => {
        const out = new Array(9);
        for (let col = 0; col < 3; col += 1) {
          for (let row = 0; row < 3; row += 1) {
            out[col * 3 + row] = a[row] * b[col * 3] + a[3 + row] * b[col * 3 + 1] + a[6 + row] * b[col * 3 + 2];
          }
        }
        return out;
      };
      return mul(rz, mul(rx, ry));
    };

    const applyMat3 = (m, v) => [
      m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
      m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
      m[2] * v[0] + m[5] * v[1] + m[8] * v[2]
    ];

    const s = {
      glowColor: String(options.glowColor ?? '#0A1B3D'),
      lineColor: options.lineColor ? String(options.lineColor) : '#2563EB',
      secondaryColor: options.secondaryColor ? String(options.secondaryColor) : '#1D4ED8',
      gradient: GRADIENTS[options.gradient ?? 'depth'] ?? 0,
      speed: Math.max(0, options.speed ?? 0.5),
      scale: clampVal(options.scale ?? 1, 0.3, 3),
      rotation: (options.rotation ?? 18) * DEG,
      rollSpeed: options.rollSpeed ?? 0.15,
      layers: clampVal(Math.round(options.layers ?? 3), 1, 3),
      waves: Math.max(0, options.waves ?? 1),
      twist: Math.max(0, options.twist ?? 1.2),
      threads: clampVal(Math.round(options.threads ?? 54), 6, 180),
      volume: clampVal(options.volume ?? 0.7, 0, 2),
      spread: clampVal(options.spread ?? 1, 0.2, 3),
      density: clampVal(options.density ?? 0.9, 0.2, 3),
      thickness: clampVal(options.thickness ?? 1.05, 0.2, 4),
      flow: options.flow ?? 0.4,
      dotLength: FIBER_STYLES[options.fiberStyle ?? 'dots'] ?? 0,
      tips: clampVal(options.tips ?? 0, 0, 1),
      foldGlow: clampVal(options.foldGlow ?? 1, 0, 3),
      perspective: clampVal(options.perspective ?? 0.65, 0, 1),
      depthOfField: clampVal(options.depthOfField ?? 0.85, 0, 2),
      focusDepth: clampVal(options.focusDepth ?? 0, -1, 1),
      particles: clampVal(options.particles ?? 0.45, 0, 2),
      sparkle: clampVal(options.sparkle ?? 0.5, 0, 2),
      glow: Math.max(0, options.glow ?? 0.8),
      brightness: Math.max(0, options.brightness ?? 1.15),
      vignette: clampVal(options.vignette ?? 0.22, 0, 1),
      grain: Math.max(0, options.grain ?? 0.04),
      mouseInteraction: options.mouseInteraction ?? true,
      hover: HOVER_EFFECTS[options.hoverEffect ?? 'focus'] ?? 0,
      mouseStrength: Math.max(0, options.mouseStrength ?? 1),
      pulseOnClick: options.pulseOnClick ?? true,
      intro: options.intro ?? true,
      lightMode: options.lightMode ?? true,
      paused: options.paused ?? false,
      dpr: options.dpr ?? 1.5
    };

    const floatTargets = !!gl.getExtension('EXT_color_buffer_float');
    const dots = link(DOT_VERTEX, DOT_FRAGMENT, DOT_UNIFORMS);
    const dust = link(DUST_VERTEX, DOT_FRAGMENT, DUST_UNIFORMS);
    const bright = link(FULLSCREEN, BRIGHT_FRAGMENT, PASS_UNIFORMS);
    const down = link(FULLSCREEN, DOWN_FRAGMENT, PASS_UNIFORMS);
    const up = link(FULLSCREEN, UP_FRAGMENT, PASS_UNIFORMS);
    const composite = link(FULLSCREEN, COMPOSITE_FRAGMENT, COMPOSITE_UNIFORMS);
    if (!dots || !dust || !bright || !down || !up || !composite) return null;

    const format = floatTargets ? gl.RGBA16F : gl.RGBA8;
    const makeTarget = () => ({ texture: null, framebuffer: gl.createFramebuffer(), width: 0, height: 0 });
    const allocate = (target, width, height) => {
      if (target.texture && target.width === width && target.height === height) return;
      if (target.texture) gl.deleteTexture(target.texture);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      target.texture = texture;
      target.width = width;
      target.height = height;
    };
    const scene = makeTarget();
    const chain = Array.from({ length: BLOOM_LEVELS }, makeTarget);
    const vao = gl.createVertexArray();

    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const probeContext = probe.getContext('2d', { willReadFrequently: true });
    const reduce = false;
    const state = {
      time: 0,
      roll: 0,
      flow: 0,
      frame: 0,
      intro: s.intro ? 0 : INTRO_SECONDS,
      width: 1,
      height: 1,
      fit: 1,
      colorKey: '',
      glow: [0.04, 0.11, 0.24],
      line: [0.15, 0.39, 0.92],
      secondary: [0.11, 0.31, 0.85],
      pointer: { x: 0, y: 0, inside: false },
      hover: { x: 0, y: 0, presence: 0, placed: false },
      look: { x: 0, y: 0, vx: 0, vy: 0 },
      focus: CAMERA + s.focusDepth * 3,
      pulse: { s: 0, age: 9, strength: 0, ribbon: 0 },
      camera: null
    };
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;

    const toRgb = (value, fallback) => {
      if (!probeContext || !value) return fallback;
      const css = /^[0-9a-f]{3,8}$/i.test(value) ? `#${value}` : value;
      probeContext.clearRect(0, 0, 1, 1);
      probeContext.fillStyle = '#000000';
      probeContext.fillStyle = css;
      probeContext.fillRect(0, 0, 1, 1);
      const [r, g, b] = probeContext.getImageData(0, 0, 1, 1).data;
      return [r / 255, g / 255, b / 255];
    };

    const resolveColors = () => {
      const key = `${s.glowColor}|${s.lineColor}|${s.secondaryColor}|${s.lightMode}`;
      if (key === state.colorKey) return;
      state.colorKey = key;
      state.glow = toRgb(s.glowColor, [0.04, 0.11, 0.24]);
      state.secondary = s.secondaryColor ? toRgb(s.secondaryColor, state.glow) : state.glow.map(c => c * 0.8);
      if (s.lineColor) state.line = toRgb(s.lineColor, state.glow);
      else state.line = s.lightMode ? state.glow : state.glow.map(c => c + (1 - c) * 0.72);
    };

    const centerLocal = (sv, t, ribbon, waves) => {
      const place = PLACEMENTS[ribbon];
      const ph = place[3];
      const x = sv * RIBBON_LENGTH;
      const y =
        waves * (0.52 * Math.sin(x * 0.43 + t * 0.31 + ph) + 0.26 * Math.sin(x * 0.79 - t * 0.23 + 1.3 + ph * 0.7)) +
        place[0] +
        x * place[2];
      const z = waves * 0.65 * Math.sin(x * 0.33 + t * 0.19 + 0.7 + ph * 1.3) + place[1];
      return [x, y, z];
    };

    const cameraFor = () => {
      const aspect = state.width / Math.max(state.height, 1);
      const eye = [0, 0, CAMERA];
      const projection = frustum(FOV, aspect, 0.1, 60);
      const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1];
      const orient = orientation(s.perspective * 0.85 + state.look.x * 0.22, 0.12 - state.look.y * 0.14, s.rotation);
      return { eye, viewProj: multiply(projection, view), orient };
    };

    const screenOf = (camera, world) => {
      const m = camera.viewProj;
      const x = m[0] * world[0] + m[4] * world[1] + m[8] * world[2] + m[12];
      const y = m[1] * world[0] + m[5] * world[1] + m[9] * world[2] + m[13];
      const w = m[3] * world[0] + m[7] * world[1] + m[11] * world[2] + m[15];
      return { x: ((x / w) * 0.5 + 0.5) * state.width, y: (0.5 - (y / w) * 0.5) * state.height, depth: w };
    };

    const nearestOnRibbon = (px, py) => {
      const camera = state.camera;
      if (!camera) return null;
      let best = null;
      for (let ribbon = 0; ribbon < s.layers; ribbon += 1) {
        for (let i = 0; i <= 72; i += 1) {
          const u = i / 72 - 0.5;
          const local = centerLocal(u, state.time, ribbon, s.waves).map(c => c * s.scale * state.fit);
          const world = applyMat3(camera.orient, local);
          const screen = screenOf(camera, world);
          const gap = Math.hypot(screen.x - px, screen.y - py);
          if (!best || gap < best.gap) best = { gap, s: u, ribbon, depth: screen.depth };
        }
      }
      return best;
    };

    const drawPass = (program, target, source, texel) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
      gl.viewport(0, 0, target.width, target.height);
      gl.useProgram(program.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, source.texture);
      gl.uniform1i(program.uniforms.uSource, 0);
      gl.uniform2f(program.uniforms.uTexel, texel[0], texel[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const render = () => {
      resolveColors();
      const camera = cameraFor();
      state.camera = camera;
      const ratio = canvas.height / Math.max(state.height, 1);
      const intro = s.paused ? 1 : clampVal(state.intro / INTRO_SECONDS, 0, 1);
      const introEase = 1 - (1 - intro) * (1 - intro) * (1 - intro);

      allocate(scene, canvas.width, canvas.height);
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);

      const dotsPerFiber = Math.round(240 * s.density);
      const blurCap = 22 * clampVal(Math.sqrt(56000 / (s.threads * dotsPerFiber * s.layers)), 0.45, 1);
      const area = Math.max(0.8 * s.thickness, 0.45) ** 2 / 0.64;
      const load = Math.pow((s.threads / 72) * s.density * area, -0.75);
      gl.useProgram(dots.program);
      const u = dots.uniforms;
      gl.uniform1f(u.uTime, state.time);
      gl.uniform1f(u.uTwist, s.twist);
      gl.uniform1f(u.uRoll, state.roll);
      gl.uniform1f(u.uWaves, s.waves);
      gl.uniform1f(u.uWidth, 0.62 * s.spread);
      gl.uniformMatrix3fv(u.uOrient, false, camera.orient);
      gl.uniform1f(u.uScale, s.scale * state.fit);
      gl.uniformMatrix4fv(u.uViewProj, false, camera.viewProj);
      gl.uniform3f(u.uEye, camera.eye[0], camera.eye[1], camera.eye[2]);
      gl.uniform2f(u.uViewport, canvas.width, canvas.height);
      gl.uniform1f(u.uDpr, ratio);
      gl.uniform1f(u.uFibers, s.threads);
      gl.uniform1f(u.uDots, dotsPerFiber);
      gl.uniform1f(u.uFlow, state.flow);
      gl.uniform1f(u.uSize, 1.6 * s.thickness);
      gl.uniform1f(u.uFocus, state.focus);
      gl.uniform1f(u.uDof, s.depthOfField);
      gl.uniform1f(u.uMaxCoc, blurCap);
      gl.uniform1f(u.uFocal, CAMERA);
      gl.uniform1f(u.uIntro, introEase);
      gl.uniform4f(u.uPulse, state.pulse.s, state.pulse.age, state.pulse.strength, state.pulse.ribbon);
      gl.uniform4f(
        u.uHover,
        state.hover.x * ratio,
        (state.height - state.hover.y) * ratio,
        140 * ratio,
        state.hover.presence * s.mouseStrength
      );
      gl.uniform1f(u.uPart, s.hover === 1 ? 1 : 0);
      gl.uniform1f(u.uDotLength, s.dotLength);
      gl.uniform1f(u.uSparkle, s.sparkle);
      gl.uniform1f(u.uDepthSpread, 0.12);
      gl.uniform1f(u.uVolume, s.volume);
      gl.uniform3f(u.uGlowColor, state.glow[0], state.glow[1], state.glow[2]);
      gl.uniform3f(u.uLineColor, state.line[0], state.line[1], state.line[2]);
      gl.uniform3f(u.uSecondaryColor, state.secondary[0], state.secondary[1], state.secondary[2]);
      gl.uniform1f(u.uTips, s.tips);
      gl.uniform1f(u.uGradient, s.gradient);
      gl.uniform1f(u.uFold, s.foldGlow);
      for (let ribbon = 0; ribbon < s.layers; ribbon += 1) {
        const place = PLACEMENTS[ribbon];
        gl.uniform1f(u.uRibbon, ribbon);
        gl.uniform4f(u.uPlace, place[0], place[1], place[2], place[3]);
        gl.uniform1f(u.uGain, RIBBON_GAIN[ribbon] * load);
        gl.uniform1f(u.uTint, RIBBON_TINT[ribbon]);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.threads * dotsPerFiber);
      }

      const dustCount = Math.round(380 * s.particles);
      if (dustCount > 0) {
        gl.useProgram(dust.program);
        const d = dust.uniforms;
        gl.uniformMatrix4fv(d.uViewProj, false, camera.viewProj);
        gl.uniform2f(d.uViewport, canvas.width, canvas.height);
        gl.uniform1f(d.uDpr, ratio);
        gl.uniform1f(d.uTime, state.time);
        gl.uniform1f(d.uSize, 2.2 * s.thickness);
        gl.uniform1f(d.uFocus, state.focus);
        gl.uniform1f(d.uDof, s.depthOfField);
        gl.uniform1f(d.uMaxCoc, 22);
        gl.uniform1f(d.uFocal, CAMERA);
        gl.uniform1f(d.uIntro, introEase);
        gl.uniform1f(d.uSparkle, s.sparkle);
        gl.uniform1f(d.uScale, s.scale * state.fit);
        gl.uniform1f(d.uGradient, s.gradient);
        gl.uniform1f(d.uGain, 1 / s.thickness);
        gl.uniform3f(d.uGlowColor, state.glow[0], state.glow[1], state.glow[2]);
        gl.uniform3f(d.uLineColor, state.line[0], state.line[1], state.line[2]);
        gl.uniform3f(d.uSecondaryColor, state.secondary[0], state.secondary[1], state.secondary[2]);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, dustCount);
      }
      gl.disable(gl.BLEND);

      const blooming = s.glow > 0.001 && !s.lightMode;
      gl.bindVertexArray(vao);
      if (blooming) {
        chain.forEach((target, index) => {
          allocate(
            target,
            Math.max(1, Math.round(canvas.width / 2 ** (index + 1))),
            Math.max(1, Math.round(canvas.height / 2 ** (index + 1)))
          );
        });
        drawPass(bright, chain[0], scene, [0.5 / scene.width, 0.5 / scene.height]);
        for (let index = 1; index < BLOOM_LEVELS; index += 1) {
          drawPass(down, chain[index], chain[index - 1], [1 / chain[index - 1].width, 1 / chain[index - 1].height]);
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        for (let index = BLOOM_LEVELS - 1; index > 0; index -= 1) {
          drawPass(up, chain[index - 1], chain[index], [0.5 / chain[index].width, 0.5 / chain[index].height]);
        }
        gl.disable(gl.BLEND);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(composite.program);
      const c = composite.uniforms;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, blooming ? chain[0].texture : scene.texture);
      gl.uniform1i(c.uScene, 0);
      gl.uniform1i(c.uBloom, 1);
      gl.uniform1f(c.uGlow, blooming ? s.glow : 0);
      gl.uniform1f(c.uBrightness, s.brightness);
      gl.uniform1f(c.uLightMode, s.lightMode ? 1 : 0);
      gl.uniform1f(c.uGrain, s.grain);
      gl.uniform1f(c.uVignette, s.vignette);
      gl.uniform1f(c.uFrame, state.frame % 977);
      gl.uniform2f(c.uView, canvas.width, canvas.height);
      gl.uniform1f(c.uDpr, ratio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindVertexArray(null);
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const baseDpr = Math.min(s.dpr || window.devicePixelRatio || 1, 1.5);
      const longest = Math.max(width, height) * baseDpr;
      const ratio = longest > MAX_RENDER_DIM ? (baseDpr * MAX_RENDER_DIM) / longest : baseDpr;
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      state.width = width;
      state.height = height;
      state.fit = clampVal(width / height / 1.5, 0.6, 1);
      render();
    };

    const frame = now => {
      raf = 0;
      if (!alive || !visible || document.hidden || s.paused) return;
      const elapsed = last ? (now - last) / 1000 : 1 / 60;
      const dt = Math.min(0.05, elapsed);
      last = now;
      state.frame += 1;
      state.time += dt * s.speed;
      state.roll += dt * s.speed * s.rollSpeed;
      state.flow += dt * s.flow * 12;
      state.intro += Math.min(elapsed, 1);
      state.pulse.age += dt;
      state.pulse.strength = Math.max(0, 1 - state.pulse.age / 1.8) ** 2;

      const { pointer, hover, look } = state;
      const active = s.mouseInteraction && pointer.inside;
      if (active && !hover.placed) {
        hover.x = pointer.x;
        hover.y = pointer.y;
        hover.placed = true;
      }
      hover.x += (pointer.x - hover.x) * (1 - Math.exp(-dt / 0.08));
      hover.y += (pointer.y - hover.y) * (1 - Math.exp(-dt / 0.08));
      const goal = active ? 1 : 0;
      hover.presence += (goal - hover.presence) * (1 - Math.exp(-dt / (goal > hover.presence ? 0.3 : 0.6)));
      if (!active && hover.presence < 0.001) hover.placed = false;
      const lookX = active ? (pointer.x / state.width - 0.5) * 0.5 : 0;
      const lookY = active ? (0.5 - pointer.y / state.height) * 0.5 : 0;
      look.vx += (30 * (lookX - look.x) - 11 * look.vx) * dt;
      look.vy += (30 * (lookY - look.y) - 11 * look.vy) * dt;
      look.x += look.vx * dt;
      look.y += look.vy * dt;

      const resting = CAMERA + s.focusDepth * 3;
      let focusGoal = resting;
      if (active && s.hover === 0) {
        const near = nearestOnRibbon(hover.x, hover.y);
        if (near) focusGoal = resting + (near.depth - resting) * hover.presence * Math.min(1, s.mouseStrength);
      }
      state.focus += (focusGoal - state.focus) * (1 - Math.exp(-dt / 0.35));

      render();
      if (!s.paused) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && alive && visible && !document.hidden && !s.paused) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const onPointerMove = event => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      state.pointer.x = x;
      state.pointer.y = y;
      state.pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      wake();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) wake();
    });
    intersection.observe(container);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', wake);
    resize();
    wake();

    return {
      setPaused(flag) {
        const next = Boolean(flag);
        if (s.paused === next) return;
        s.paused = next;
        if (!s.paused) wake();
      },
      setOpacity(val) {
        container.style.opacity = String(clampVal(val, 0, 1));
      },
      restartIntro() {
        state.intro = 0;
        wake();
      }
    };
  };

  /* ========================================================================
     2. DEPTHCAROUSEL (React Bits + GSAP 3D Depth Stack)
     ======================================================================== */
  window.initDepthCarousel = function initDepthCarousel(container, options = {}) {
    if (!container) return null;
    const items = Array.isArray(options.items) ? options.items : [];
    const count = items.length;
    if (!count) return null;

    const cfg = {
      count,
      cardWidth: options.cardWidth ?? 280,
      cardHeight: options.cardHeight ?? 360,
      radius: options.radius ?? 18,
      tint: options.tint ?? '#0A1B3D',
      depth: options.depth ?? 200,
      spread: options.spread ?? 84,
      tilt: options.tilt ?? 22,
      tiltDirection: options.tiltDirection ?? 'right',
      perspective: options.perspective ?? 1400,
      visibleCards: options.visibleCards ?? 4,
      falloff: options.falloff ?? 0.2,
      blur: options.blur ?? 5,
      duration: options.duration ?? 700,
      ease: options.ease ?? 'power3.out',
      autoplay: options.autoplay ?? true,
      autoplayDelay: options.autoplayDelay ?? 3600,
      loop: options.loop ?? true,
      showControls: options.showControls ?? true,
      showIndicators: options.showIndicators ?? true,
      showCardCaption: options.showCardCaption ?? false,
      onChange: typeof options.onChange === 'function' ? options.onChange : null
    };

    container.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'depth-carousel';
    root.style.setProperty('--dc-perspective', `${cfg.perspective}px`);
    root.setAttribute('role', 'group');
    root.setAttribute('aria-roledescription', 'carousel');
    root.setAttribute('aria-label', options.ariaLabel || 'Team Depth Carousel');
    root.tabIndex = 0;

    const stage = document.createElement('div');
    stage.className = 'depth-carousel__stage';
    root.appendChild(stage);

    const cardEls = [];
    const overlayEls = [];
    const dotEls = [];

    const clampVal = (v, min, max) => Math.min(Math.max(v, min), max);

    items.forEach((item, i) => {
      const card = document.createElement('div');
      card.className = 'depth-carousel__card';
      card.style.width = `${cfg.cardWidth}px`;
      card.style.height = `${cfg.cardHeight}px`;
      card.style.borderRadius = `${cfg.radius}px`;
      if (item.bg) card.style.background = item.bg;
      card.setAttribute('aria-roledescription', 'slide');
      card.setAttribute('aria-label', `${i + 1} of ${count}`);

      const img = document.createElement('img');
      img.className = 'depth-carousel__img';
      img.src = item.image;
      img.alt = item.alt || item.name || '';
      img.draggable = false;
      if (item.imgPos) img.style.objectPosition = item.imgPos;
      if (item.imgFit) img.style.objectFit = item.imgFit;

      const ov = document.createElement('span');
      ov.className = 'depth-carousel__tint';
      ov.style.background = cfg.tint;

      card.appendChild(img);
      card.appendChild(ov);
      if (cfg.showCardCaption) {
        const caption = document.createElement('div');
        caption.className = 'dc-card-caption';
        caption.innerHTML = `<div class="dc-card-caption__name">${item.name || ''}</div><div class="dc-card-caption__role">${item.role || ''}</div>`;
        card.appendChild(caption);
      }
      card.addEventListener('click', () => {
        if (drag && drag.moved) return;
        setFocus(i, true);
      });

      stage.appendChild(card);
      cardEls.push(card);
      overlayEls.push(ov);
    });

    if (cfg.showControls && count > 1) {
      const prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'depth-carousel__arrow depth-carousel__arrow--prev';
      prev.setAttribute('aria-label', 'Previous slide');
      prev.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      prev.addEventListener('click', () => navigateBy(-1));

      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'depth-carousel__arrow depth-carousel__arrow--next';
      next.setAttribute('aria-label', 'Next slide');
      next.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      next.addEventListener('click', () => navigateBy(1));

      root.appendChild(prev);
      root.appendChild(next);
    }

    if (cfg.showIndicators && count > 1) {
      const dots = document.createElement('div');
      dots.className = 'depth-carousel__dots';
      dots.setAttribute('role', 'tablist');
      dots.setAttribute('aria-label', 'Slides');
      items.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.role = 'tab';
        dot.className = `depth-carousel__dot${i === 0 ? ' is-active' : ''}`;
        dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
        dot.addEventListener('click', () => setFocus(i, true));
        dots.appendChild(dot);
        dotEls.push(dot);
      });
      root.appendChild(dots);
    }

    container.appendChild(root);

    let pos = 0;
    let focus = 0;
    let scale = 1;
    let activeTween = null;
    let fallbackRaf = 0;
    let drag = null;
    let wheelTimer = null;
    let autoTimer = null;
    let hovered = false;
    let isFocused = false;

    const updateUI = idx => {
      cardEls.forEach((el, i) => el.setAttribute('aria-hidden', idx !== i ? 'true' : 'false'));
      dotEls.forEach((d, i) => {
        d.classList.toggle('is-active', i === idx);
        d.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });
      if (cfg.onChange) cfg.onChange(idx, items[idx]);
    };

    const layout = p => {
      const dir = cfg.tiltDirection === 'left' ? -1 : 1;
      for (let i = 0; i < count; i++) {
        const el = cardEls[i];
        let d = i - p;
        if (cfg.loop && count > 1) {
          d = ((d % count) + count) % count;
          // For compact 3-4 item rosters, keep more cards visibly stacked in depth behind active card
          const wrapCutoff = count <= 4 ? count - 0.85 : count / 2;
          if (d > wrapCutoff) d -= count;
        }
        const back = Math.max(0, d);
        const shown = Math.abs(d) <= cfg.visibleCards + 0.5;
        const tz = -cfg.depth * d;
        const tx = dir * cfg.spread * d;
        const ry = dir * cfg.tilt * clampVal(d, 0, 1);
        let opacity = d < 0 ? Math.max(0, 1 + d) : 1;
        if (!shown) opacity = 0;
        const brightness = Math.max(0.28, 1 - back * cfg.falloff);
        const blurPx = cfg.blur > 0 ? Math.min(cfg.blur, (back / Math.max(1, cfg.visibleCards)) * cfg.blur) : 0;
        const zi = Math.round(2000 - d * 20);

        el.style.transform = `translate(-50%, -50%) scale(${scale}) translateX(${tx.toFixed(2)}px) translateZ(${tz.toFixed(2)}px) rotateY(${ry.toFixed(3)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = `brightness(${brightness.toFixed(3)}) blur(${blurPx.toFixed(2)}px)`;
        el.style.zIndex = String(zi);
        el.style.pointerEvents = shown && opacity > 0.05 ? 'auto' : 'none';

        const ov = overlayEls[i];
        if (ov) ov.style.opacity = clampVal(back * cfg.falloff * 1.15, 0, 0.78).toFixed(3);
      }
    };

    const killAnim = () => {
      if (activeTween) {
        activeTween.kill();
        activeTween = null;
      }
      if (fallbackRaf) {
        cancelAnimationFrame(fallbackRaf);
        fallbackRaf = 0;
      }
    };

    const tweenTo = (target, animate) => {
      killAnim();
      const dur = animate ? cfg.duration / 1000 : 0;
      if (dur > 0 && window.gsap) {
        const proxy = { p: pos };
        activeTween = window.gsap.to(proxy, {
          p: target,
          duration: dur,
          ease: cfg.ease,
          onUpdate: () => {
            pos = proxy.p;
            layout(pos);
          },
          onComplete: () => {
            pos = ((pos % count) + count) % count;
            layout(pos);
            activeTween = null;
          }
        });
      } else if (dur > 0) {
        const start = pos;
        const t0 = performance.now();
        const durMs = cfg.duration;
        const step = now => {
          const t = Math.min(1, (now - t0) / durMs);
          const eased = 1 - Math.pow(1 - t, 3);
          pos = start + (target - start) * eased;
          layout(pos);
          if (t < 1) {
            fallbackRaf = requestAnimationFrame(step);
          } else {
            pos = ((pos % count) + count) % count;
            layout(pos);
            fallbackRaf = 0;
          }
        };
        fallbackRaf = requestAnimationFrame(step);
      } else {
        pos = ((target % count) + count) % count;
        layout(pos);
      }
    };

    const setFocus = (rawIndex, animate = true) => {
      const idx = cfg.loop ? ((rawIndex % count) + count) % count : clampVal(rawIndex, 0, count - 1);
      let delta = idx - pos;
      if (cfg.loop && count > 1) {
        delta = ((delta % count) + count) % count;
        if (delta > count / 2) delta -= count;
      }
      tweenTo(pos + delta, animate);
      if (idx !== focus) {
        focus = idx;
        updateUI(idx);
      }
    };

    const navigateBy = step => setFocus(focus + step, true);

    const ro = new ResizeObserver(entries => {
      const w = entries[0].contentRect.width;
      const needed =
        w < 540
          ? cfg.cardWidth + Math.abs(cfg.spread) * 1.15 + 32
          : cfg.cardWidth + Math.abs(cfg.spread) * 2 + 120;
      scale = clampVal(w / needed, 0.58, 1);
      layout(pos);
    });
    ro.observe(root);

    root.addEventListener(
      'wheel',
      e => {
        if (count < 2) return;
        // Let vertical page scroll flow freely unless user scrolls horizontally over carousel
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        killAnim();
        const delta = e.deltaMode === 1 ? e.deltaX * 24 : e.deltaX;
        const step = clampVal(delta / (cfg.cardWidth * 0.9), -0.6, 0.6);
        pos += step;
        layout(pos);
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => setFocus(Math.round(pos), true), 130);
      },
      { passive: false }
    );

    root.addEventListener('pointerdown', e => {
      if (count < 2 || e.target.closest('button')) return;
      killAnim();
      drag = { x: e.clientX, startPos: pos, lastX: e.clientX, lastT: performance.now(), v: 0, moved: false, id: e.pointerId };
    });

    root.addEventListener('pointermove', e => {
      if (!drag) return;
      const stepPx = Math.max(cfg.cardWidth * 0.55 * scale, 40);
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
        try { root.setPointerCapture(drag.id); } catch (_) {}
      }
      if (!drag.moved) return;
      const now = performance.now();
      const dt = Math.max(now - drag.lastT, 1);
      drag.v = (e.clientX - drag.lastX) / dt;
      drag.lastX = e.clientX;
      drag.lastT = now;
      pos = drag.startPos - dx / stepPx;
      layout(pos);
    });

    const endDrag = () => {
      if (!drag) return;
      const currentDrag = drag;
      drag = null;
      if (!currentDrag.moved) return;
      const stepPx = Math.max(cfg.cardWidth * 0.55 * scale, 40);
      const projected = pos - (currentDrag.v * 180) / stepPx;
      setFocus(Math.round(projected), true);
    };
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);

    root.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateBy(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateBy(1);
      }
    });

    if (cfg.autoplay && count >= 2) {
      root.addEventListener('mouseenter', () => { hovered = true; });
      root.addEventListener('mouseleave', () => { hovered = false; });
      root.addEventListener('focusin', () => { isFocused = true; });
      root.addEventListener('focusout', () => { isFocused = false; });
      autoTimer = setInterval(() => {
        if (!hovered && !isFocused && !document.hidden) navigateBy(1);
      }, Math.max(cfg.autoplayDelay, 1200));
    }

    layout(0);
    updateUI(0);
    return { setFocus, navigateBy };
  };

  /* ========================================================================
     3. SPECULARBUTTON (Shared Offscreen WebGL2 Rim-Light Renderer for All Buttons)
     ======================================================================== */
  const specularItems = [];
  let specularShared = null;

  function ensureSpecularRenderer() {
    if (specularShared) return specularShared;

    const PAD = 24;
    const TAU = Math.PI * 2;
    const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;
    const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uRadius;
uniform float uPx;
uniform float uSpot;
uniform vec2 uEntry;
uniform vec3 uLineColor;
uniform vec3 uBaseColor;
uniform float uIntensity;
uniform vec2 uWindow;
uniform float uThickness;
uniform float uGlow;
out vec4 outColor;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float loopPosition(vec2 p, vec2 b, float r) {
  vec2 inner = b - r;
  float arc = 1.5707963 * r;
  float quarter = inner.x + inner.y + arc;
  vec2 a = abs(p);
  vec2 q = a - inner;
  float s = q.x > 0.0 && q.y > 0.0
    ? inner.y + atan(q.y, q.x) * r
    : (q.x > q.y ? min(a.y, inner.y) : inner.y + arc + inner.x - min(a.x, inner.x));
  if (p.x < 0.0) s = p.y >= 0.0 ? 2.0 * quarter - s : 2.0 * quarter + s;
  else if (p.y < 0.0) s = 4.0 * quarter - s;
  return s / max(4.0 * quarter, 0.0001);
}

float lobe(float position, float center) {
  float gap = abs(fract(position - center + 0.5) - 0.5);
  return 1.0 - smoothstep(uWindow.x, uWindow.x + uWindow.y, gap);
}

void main() {
  vec2 p = gl_FragCoord.xy - uCenter;
  float d = roundedBox(p, uHalf, uRadius);
  float position = loopPosition(p, uHalf, uRadius);
  float key = lobe(position, uSpot);
  float back = lobe(position, uSpot + 0.5);
  float streak = key + back * 0.45;
  float width = max(uThickness * uPx * mix(1.0, max(key, back), 0.6), 0.35);
  float band = smoothstep(-width - 0.6, -width + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float hair = smoothstep(-uPx - 0.6, -uPx + 0.6, d) * (1.0 - smoothstep(-0.6, 0.6, d));
  float inside = 1.0 - smoothstep(-0.6, 0.6, d);
  vec2 pool = (p - uEntry) / (uHalf.y * vec2(1.6, 1.1));
  float glow = streak * 0.2 * exp(-abs(d + width * 0.5) / (5.0 * uPx)) + inside * 0.08 * exp(-dot(pool, pool));
  float light = clamp((band * streak + glow * uGlow) * uIntensity, 0.0, 1.0);
  vec4 base = vec4(uBaseColor, 1.0) * hair * 0.6;
  outColor = vec4(uLineColor, 1.0) * light + base * (1.0 - light);
}`;

    const glCanvas = document.createElement('canvas');
    const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
      gl.deleteShader(sh);
      return null;
    };

    const v = compile(gl.VERTEX_SHADER, VERTEX);
    const f = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const prog = gl.createProgram();
    if (!v || !f || !prog) return null;
    gl.attachShader(prog, v);
    gl.attachShader(prog, f);
    gl.bindAttribLocation(prog, 0, 'aPosition');
    gl.linkProgram(prog);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const u = {};
    ['uCenter', 'uHalf', 'uRadius', 'uPx', 'uSpot', 'uEntry', 'uLineColor', 'uBaseColor', 'uIntensity', 'uWindow', 'uThickness', 'uGlow'].forEach(name => {
      u[name] = gl.getUniformLocation(prog, name);
    });

    const buf = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const colorCache = new Map();
    const toRgb = val => {
      if (colorCache.has(val)) return colorCache.get(val);
      let rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#000000';
        probe.fillStyle = val;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
        rgb = [r / 255, g / 255, b / 255];
      }
      colorCache.set(val, rgb);
      return rgb;
    };

    const clampVal = (v, min, max) => Math.min(max, Math.max(min, v));
    const wrap = v => v - Math.floor(v);

    const loopPosition = (x, y, halfX, halfY, r) => {
      const innerX = halfX - r;
      const innerY = halfY - r;
      const arc = (Math.PI / 2) * r;
      const quarter = innerX + innerY + arc;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      const qx = ax - innerX;
      const qy = ay - innerY;
      let s;
      if (qx > 0 && qy > 0) s = innerY + Math.atan2(qy, qx) * r;
      else if (qx > qy) s = Math.min(ay, innerY);
      else s = innerY + arc + innerX - Math.min(ax, innerX);
      if (x < 0) s = y >= 0 ? 2 * quarter - s : 2 * quarter + s;
      else if (y < 0) s = 4 * quarter - s;
      return wrap(s / Math.max(4 * quarter, 0.0001));
    };

    const rimPoint = (position, halfX, halfY, r) => {
      const innerX = halfX - r;
      const innerY = halfY - r;
      const arc = (Math.PI / 2) * r;
      const quarter = innerX + innerY + arc;
      let s = wrap(position) * 4 * quarter;
      let signX = 1;
      let signY = 1;
      if (s > 3 * quarter) { s = 4 * quarter - s; signY = -1; }
      else if (s > 2 * quarter) { s -= 2 * quarter; signX = -1; signY = -1; }
      else if (s > quarter) { s = 2 * quarter - s; signX = -1; }
      let x = innerX - (s - innerY - arc);
      let y = halfY;
      if (s <= innerY) { x = halfX; y = s; }
      else if (s <= innerY + arc) {
        const angle = (s - innerY) / Math.max(r, 0.0001);
        x = innerX + Math.cos(angle) * r;
        y = innerY + Math.sin(angle) * r;
      }
      return [x * signX, y * signY];
    };

    const pointer = { x: 0, y: 0, known: false };
    let raf = 0;
    let last = 0;

    const restSpot = item => {
      const r = Math.min(item.radius, item.width / 2, item.height / 2);
      const inset = r * (1 - Math.SQRT1_2);
      return loopPosition(inset - item.width / 2, item.height / 2 - inset, item.width / 2, item.height / 2, r);
    };

    const drawOne = item => {
      const w = item.width;
      const h = item.height;
      const ratio = item.ratio;
      const pw = Math.max(1, Math.round((w + PAD * 2) * ratio));
      const ph = Math.max(1, Math.round((h + PAD * 2) * ratio));
      if (item.canvas.width !== pw || item.canvas.height !== ph) {
        item.canvas.width = pw;
        item.canvas.height = ph;
      }
      if (glCanvas.width !== pw || glCanvas.height !== ph) {
        glCanvas.width = pw;
        glCanvas.height = ph;
      }

      const scaleX = pw / (w + PAD * 2);
      const scaleY = ph / (h + PAD * 2);
      const r = Math.min(item.radius, w / 2, h / 2);
      const [rimX, rimY] = rimPoint(item.spot, w / 2, h / 2, r);
      const pull = 1 - Math.min(0.35 * (h / 2), Math.hypot(rimX, rimY)) / Math.max(Math.hypot(rimX, rimY), 0.0001);

      gl.viewport(0, 0, pw, ph);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniform2f(u.uCenter, (PAD + w / 2) * scaleX, (PAD + h / 2) * scaleY);
      gl.uniform2f(u.uHalf, (w / 2) * scaleX, (h / 2) * scaleY);
      gl.uniform1f(u.uRadius, r * scaleX);
      gl.uniform1f(u.uPx, ratio);
      gl.uniform1f(u.uSpot, item.spot);
      gl.uniform2f(u.uEntry, rimX * pull * scaleX, rimY * pull * scaleY);
      gl.uniform3fv(u.uLineColor, toRgb(item.lineColor));
      gl.uniform3fv(u.uBaseColor, toRgb(item.baseColor));
      gl.uniform1f(u.uIntensity, item.intensity * (item.level + item.press * 0.8));
      gl.uniform2f(u.uWindow, item.shineSize / 360 + item.press * 0.06, item.shineFade / 360 + 0.0001);
      gl.uniform1f(u.uThickness, item.thickness);
      gl.uniform1f(u.uGlow, item.glow);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      item.ctx.clearRect(0, 0, pw, ph);
      item.ctx.drawImage(glCanvas, 0, 0);
    };

    const aim = item => {
      if (!pointer.known || item.btn.disabled) return null;
      const rect = item.btn.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const sc = rect.width / item.width || 1;
      const halfX = item.width / 2;
      const halfY = item.height / 2;
      const x = (pointer.x - rect.left - rect.width / 2) / sc;
      const y = (rect.top + rect.height / 2 - pointer.y) / sc;
      const distance = Math.hypot(Math.max(Math.abs(x) - halfX, 0), Math.max(Math.abs(y) - halfY, 0));
      const t = clampVal(1 - distance / item.proximity, 0, 1);
      const near = t * t * (3 - 2 * t);
      const r = Math.min(item.radius, halfX, halfY);
      const nearest = loopPosition(x, y, halfX, halfY, r);
      if (distance > 0) return { spot: nearest, near };
      const depth = clampVal(Math.min(halfX - Math.abs(x), halfY - Math.abs(y)) / (halfY * 0.8), 0, 1);
      const sway = restSpot(item) - (x / halfX) * 0.06 - (y / halfY) * 0.02;
      const offset = sway - nearest - Math.round(sway - nearest);
      return { spot: wrap(nearest + offset * depth * depth * (3 - 2 * depth)), near };
    };

    const frame = now => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      let anyBusy = false;

      for (const item of specularItems) {
        if (!item.visible || item.width <= 1 || item.height <= 1) continue;
        if (!item.ready) {
          item.spot = restSpot(item);
          item.level = item.idleIntensity;
          item.ready = true;
          drawOne(item);
        }

        const target = aim(item);
        const steering = !!target && target.near > 0;
        let diff = 0;
        if (item.autoAnimate && !steering) {
          item.spot = wrap(item.spot + (item.speed / TAU) * dt);
          anyBusy = true;
        } else {
          diff = (steering ? target.spot : restSpot(item)) - item.spot;
          diff -= Math.round(diff);
          item.spot = wrap(item.spot + diff * (1 - Math.exp(-dt * 8)));
        }
        const levelGoal = item.autoAnimate ? 1 : item.idleIntensity + (1 - item.idleIntensity) * (target ? target.near : 0);
        item.level += (levelGoal - item.level) * (1 - Math.exp(-dt * 7));
        item.press *= Math.exp(-dt * 5);

        const active =
          Math.abs(diff) > 0.0003 ||
          Math.abs(levelGoal - item.level) > 0.002 ||
          item.press > 0.003 ||
          item.dirty;

        if (active) {
          item.dirty = false;
          drawOne(item);
        }
        if (Math.abs(diff) > 0.0003 || Math.abs(levelGoal - item.level) > 0.002 || item.press > 0.003) {
          anyBusy = true;
        }
      }

      if (anyBusy) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    window.addEventListener('pointermove', e => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.known = true;
      wake();
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      pointer.known = false;
      wake();
    });

    specularShared = { wake, drawOne };
    return specularShared;
  }

  function styleSpecularVariant(item) {
    const el = item.btn;
    el.classList.remove('specular-btn-navy', 'specular-btn-ivory', 'specular-btn-edutech');
    if (el.classList.contains('edutech-portal-btn')) {
      el.classList.add('specular-btn-edutech');
      item.lineColor = '#ffffff';
      item.baseColor = '#93c5fd';
      item.radius = 16;
      item.glow = 1.1;
      item.idleIntensity = 0.42;
      item.autoAnimate = true;
      item.speed = 0.35;
    } else if (
      el.classList.contains('btn-primary') ||
      el.classList.contains('project-link-primary') ||
      el.classList.contains('folder-btn-primary') ||
      (el.classList.contains('filter-btn') && el.classList.contains('active'))
    ) {
      el.classList.add('specular-btn-navy');
      item.lineColor = '#ffffff';
      item.baseColor = '#60a5fa';
      item.radius = 14;
      item.glow = 1.0;
      item.idleIntensity = 0.38;
      item.autoAnimate = false;
    } else {
      el.classList.add('specular-btn-ivory');
      item.lineColor = '#0A1B3D';
      item.baseColor = '#64748B';
      item.radius = 14;
      item.glow = 0.72;
      item.idleIntensity = 0.28;
      item.autoAnimate = false;
    }
    item.dirty = true;
  }

  window.initSpecularButtons = function initSpecularButtons(selector) {
    const renderer = ensureSpecularRenderer();
    if (!renderer) return;
    const nodes = document.querySelectorAll(selector);
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        const item = entry.target._specularItem;
        if (!item) continue;
        item.width = Math.max(1, Math.round(entry.target.offsetWidth));
        item.height = Math.max(1, Math.round(entry.target.offsetHeight));
        item.ratio = Math.min(window.devicePixelRatio || 1, 2);
        item.dirty = true;
      }
      renderer.wake();
    });
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const item = entry.target._specularItem;
        if (!item) continue;
        item.visible = entry.isIntersecting;
        if (item.visible) item.dirty = true;
      }
      renderer.wake();
    });

    nodes.forEach(btn => {
      if (btn._specularItem) return;
      const lightCanvas = document.createElement('canvas');
      lightCanvas.className = 'specular-button__light';
      lightCanvas.setAttribute('aria-hidden', 'true');
      const ctx = lightCanvas.getContext('2d');
      if (!ctx) return;

      const labelSpan = document.createElement('span');
      labelSpan.className = 'specular-button__label';
      while (btn.firstChild) labelSpan.appendChild(btn.firstChild);
      btn.appendChild(lightCanvas);
      btn.appendChild(labelSpan);
      btn.classList.add('specular-button');

      const item = {
        btn,
        canvas: lightCanvas,
        ctx,
        width: Math.max(1, btn.offsetWidth || 120),
        height: Math.max(1, btn.offsetHeight || 40),
        ratio: Math.min(window.devicePixelRatio || 1, 2),
        radius: 14,
        lineColor: '#ffffff',
        baseColor: '#60a5fa',
        intensity: 1,
        idleIntensity: 0.35,
        shineSize: 12,
        shineFade: 34,
        thickness: 1.25,
        glow: 1,
        proximity: 250,
        autoAnimate: false,
        speed: 0.35,
        spot: 0,
        level: 0.35,
        press: 0,
        ready: false,
        visible: true,
        dirty: true
      };
      styleSpecularVariant(item);
      btn._specularItem = item;
      specularItems.push(item);

      btn.addEventListener('pointerdown', () => {
        if (!btn.disabled) item.press = 1;
        renderer.wake();
      });

      ro.observe(btn);
      io.observe(btn);
    });

    renderer.wake();
  };

  window.refreshSpecularButtons = function refreshSpecularButtons() {
    for (const item of specularItems) styleSpecularVariant(item);
    specularShared?.wake();
  };

  /* ========================================================================
     4. INTERACTIVE MASTER PORTFOLIO FOLDER (#work)
     ======================================================================== */
  window.initMasterFolder = function initMasterFolder(showcaseEl) {
    if (!showcaseEl) return null;
    const stage = showcaseEl.querySelector('.master-folder-stage');
    const closeBtn = showcaseEl.querySelector('#close-master-folder-btn');
    const hintEl = showcaseEl.querySelector('.mf-front-hint');
    if (!stage) return null;

    stage.tabIndex = 0;
    stage.setAttribute('role', 'button');
    stage.setAttribute('aria-expanded', 'false');

    const setOpen = next => {
      const isOpen = Boolean(next);
      showcaseEl.classList.toggle('is-open', isOpen);
      stage.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      stage.setAttribute('data-cursor-label', isOpen ? 'Close Folder' : 'Open Folder');
      if (hintEl) {
        hintEl.textContent = isOpen
          ? 'All 8 client dossiers open — click to close'
          : 'Click papers to open all 8 projects';
      }
      setTimeout(() => window.refreshSpecularButtons?.(), 80);
    };

    const toggle = () => setOpen(!showcaseEl.classList.contains('is-open'));
    stage.addEventListener('click', toggle);
    stage.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        setOpen(false);
        stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    return { setOpen, toggle };
  };

  /* ========================================================================
     5. DOCK (React Bits Spring Physics Dock for Official Channels)
     ======================================================================== */
  window.initDock = function initDock(container, options = {}) {
    if (!container) return null;
    const items = Array.isArray(options.items) ? options.items : [];
    if (!items.length) return null;

    const rawBase = Math.max(24, options.baseItemSize ?? 48);
    const rawPeak = Math.max(rawBase, options.magnification ?? 68);
    const rawThickness = Math.max(rawBase, options.panelHeight ?? 62);
    const rawGap = Math.max(0, options.gap ?? 10);
    const distanceBase = Math.max(1, options.distance ?? 170);
    const roundness = Math.min(1, Math.max(0, options.roundness ?? 0.46));
    const mass = Math.max(0.01, options.spring?.mass ?? 0.1);
    const stiffness = Math.max(1, options.spring?.stiffness ?? 150);
    const damping = Math.max(0, options.spring?.damping ?? 12);
    const bounce = options.bounce ?? true;

    const EDGE = 10;
    const HOP = 0.4;
    const HOP_TIME = 0.38;
    const totalLen = items.length * rawBase + rawGap * Math.max(0, items.length - 1) + rawThickness - rawBase + (rawPeak - rawBase);

    container.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'dock dock--bottom';
    root.setAttribute('role', 'toolbar');
    root.setAttribute('aria-label', 'Official Channels & Community');
    root.style.setProperty('--dock-panel', 'rgba(255, 253, 248, 0.88)');
    root.style.setProperty('--dock-panel-edge', 'rgba(10, 27, 61, 0.14)');
    root.style.setProperty('--dock-panel-highlight', 'rgba(255, 255, 255, 0.95)');
    root.style.setProperty('--dock-panel-shadow', '0 16px 34px -18px rgba(10, 27, 61, 0.28), 0 4px 12px -6px rgba(10, 27, 61, 0.12)');
    root.style.setProperty('--dock-tile', 'linear-gradient(180deg, #ffffff 0%, #f7efe0 100%)');
    root.style.setProperty('--dock-tile-edge', 'rgba(10, 27, 61, 0.12)');
    root.style.setProperty('--dock-tile-highlight', '#ffffff');
    root.style.setProperty('--dock-tile-shadow', '0 4px 10px -4px rgba(10, 27, 61, 0.2)');
    root.style.setProperty('--dock-label', '#0A1B3D');
    root.style.setProperty('--dock-label-ink', '#FFFFFF');
    root.style.setProperty('--dock-round', String(roundness));

    let fit = 1;
    let base = rawBase;
    let peak = rawPeak;
    let gap = rawGap;
    let distance = distanceBase;

    const applySizing = nextFit => {
      fit = nextFit;
      base = rawBase * fit;
      peak = rawPeak * fit;
      gap = rawGap * fit;
      distance = distanceBase * fit;
      const thickness = rawThickness * fit;
      root.style.setProperty('--dock-base', `${base}px`);
      root.style.setProperty('--dock-thickness', `${thickness}px`);
      root.style.setProperty('--dock-gap', `${gap}px`);
      root.style.setProperty('--dock-pad', `${(thickness - base) / 2}px`);
    };

    const itemNodes = [];
    items.forEach((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-item';
      btn.setAttribute('aria-label', item.label);
      if (item.color) btn.style.color = item.color;

      const tile = document.createElement('span');
      tile.className = 'dock-tile';
      const face = document.createElement('span');
      face.className = 'dock-face';
      face.innerHTML = item.svg;
      tile.appendChild(face);
      btn.appendChild(tile);

      const label = document.createElement('span');
      label.className = 'dock-label';
      label.setAttribute('aria-hidden', 'true');
      label.textContent = item.label;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        hop(index);
        if (item.href) {
          if (item.href.startsWith('http')) window.open(item.href, '_blank', 'noopener,noreferrer');
          else window.location.href = item.href;
        }
      });

      root.appendChild(btn);
      itemNodes.push(btn);
    });
    container.appendChild(root);

    const motion = new Map();
    const pointer = { x: 0, inside: false };
    let raf = 0;
    let last = 0;

    const stateOf = i => {
      let s = motion.get(i);
      if (!s) {
        s = { size: base, velocity: 0, lift: 0, rise: 0, launch: 0, gravity: 0, hopping: false, drawn: '' };
        motion.set(i, s);
      }
      return s;
    };

    const hop = index => {
      if (!bounce) return;
      const node = itemNodes[index];
      const s = stateOf(index);
      if (!node || s.hopping) return;
      const height = s.size * HOP;
      s.gravity = (8 * height) / (HOP_TIME * HOP_TIME);
      s.launch = (s.gravity * HOP_TIME) / 2;
      s.rise = s.launch;
      s.hopping = true;
      node.setAttribute('data-hop', '');
      wake();
    };

    const tick = now => {
      raf = 0;
      const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
      last = now;
      const rect = root.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      let cursor = -(items.length * base + gap * Math.max(0, items.length - 1)) / 2;
      const rest = items.map(() => {
        const mid = cursor + base / 2;
        cursor += base + gap;
        return mid;
      });
      const focus = pointer.inside ? pointer.x - center : null;
      const steps = Math.max(1, Math.ceil(dt * 240));
      const h = dt / steps;
      const k = stiffness / mass;
      const c = damping / mass;
      let moving = false;

      items.forEach((_, i) => {
        const node = itemNodes[i];
        const s = stateOf(i);
        const reach = focus === null ? 1 : Math.abs(focus - rest[i]) / distance;
        const target = base + (peak - base) * (reach < 1 ? Math.cos((reach * Math.PI) / 2) ** 2 : 0);
        for (let step = 0; step < steps; step++) {
          s.velocity = (s.velocity + h * k * (target - s.size)) / (1 + h * c + h * h * k);
          s.size += s.velocity * h;
          if (!s.hopping) continue;
          s.rise -= s.gravity * h;
          s.lift += s.rise * h;
          if (s.lift > 0) continue;
          s.lift = 0;
          s.rise *= -0.36;
          if (s.rise < s.launch * 0.2) {
            s.rise = 0;
            s.hopping = false;
            node.removeAttribute('data-hop');
          }
        }
        if (Math.abs(s.velocity) < 0.01 && Math.abs(target - s.size) < 0.01) {
          s.size = target;
          s.velocity = 0;
        } else {
          moving = true;
        }
        if (s.hopping) moving = true;
        const size = Math.max(1, s.size);
        const drawn = `${size.toFixed(2)} ${s.lift.toFixed(2)}`;
        if (drawn === s.drawn) return;
        s.drawn = drawn;
        node.style.width = `${size}px`;
        node.style.height = `${size}px`;
        const tile = node.firstElementChild;
        if (tile) tile.style.transform = `translate(0, ${-s.lift}px) scale(${size / base})`;
      });

      if (moving) raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const measure = () => {
      const host = container;
      const avail = host.clientWidth || 300;
      const next = totalLen > 0 ? Math.min(1, Math.max(0.52, (avail - 8) / totalLen)) : 1;
      applySizing(Math.round(next * 1000) / 1000);
      motion.clear();
      itemNodes.forEach(n => {
        n.style.width = `${base}px`;
        n.style.height = `${base}px`;
        if (n.firstElementChild) n.firstElementChild.style.transform = '';
      });
    };

    const ro = new ResizeObserver(measure);
    ro.observe(container);
    root.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.inside = true; wake(); });
    root.addEventListener('pointerleave', () => { pointer.inside = false; wake(); });
    measure();
    return { hop };
  };

  /* ========================================================================
     6. INFINITEMENU (React Bits WebGL2 3D Sphere for WHAT WE DO)
     ======================================================================== */
  window.initInfiniteMenu = function initInfiniteMenu(container, options = {}) {
    if (!container) return null;
    const items = Array.isArray(options.items) ? options.items : [];
    if (!items.length) return null;

    container.innerHTML = `
      <canvas class="infinite-menu__canvas"></canvas>
      <div class="infinite-menu__info" data-moving="true" data-layout="side">
        <h3 class="infinite-menu__title"></h3>
        <p class="infinite-menu__description"></p>
        <button type="button" class="infinite-menu__action" aria-label="Explore service">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 17L17 7M17 7H9M17 7V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    `;
    container.style.setProperty('--infinite-menu-text', '#FFFFFF');
    container.style.setProperty('--infinite-menu-accent', options.accentColor || '#FFFFFF');
    container.style.setProperty('--infinite-menu-on-accent', '#0A1B3D');
    container.setAttribute('tabindex', '0');
    container.setAttribute('role', 'group');
    container.setAttribute('aria-roledescription', 'carousel');

    const canvas = container.querySelector('.infinite-menu__canvas');
    const infoEl = container.querySelector('.infinite-menu__info');
    const titleEl = container.querySelector('.infinite-menu__title');
    const descEl = container.querySelector('.infinite-menu__description');
    const actionBtn = container.querySelector('.infinite-menu__action');
    const gl = canvas?.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!canvas || !gl) return null;

    const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aTile;
uniform vec4 uOrientation;
uniform mat4 uProjection;
uniform float uCamera;
uniform float uRadius;
uniform float uTileRadius;
uniform float uAspect;
uniform vec4 uSpin;
uniform float uStretch;
uniform float uShift;
out vec2 vUv;
out float vFront;
flat out float vItem;

vec3 rotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

void main() {
  vec3 center = normalize(rotate(uOrientation, aTile.xyz));
  vec3 reference = abs(center.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(reference, center));
  vec3 bitangent = cross(center, tangent);
  float front = max(center.z, 0.0);
  vec3 offset = (tangent * aCorner.x * uAspect + bitangent * aCorner.y) * uTileRadius * mix(0.5, 1.0, front);
  vec3 motion = cross(uSpin.xyz, center);
  float sweep = length(motion);
  if (sweep > 0.0001) {
    vec3 direction = motion / sweep;
    float amount = min(0.9, uSpin.w * uStretch * 0.12) * sweep;
    offset += direction * dot(offset, direction) * amount;
  }
  vec3 world = normalize(center * uRadius + offset) * uRadius * (1.0 + 0.003 * center.z);
  gl_Position = uProjection * vec4(world.xy, world.z - uCamera, 1.0);
  gl_Position.y += uShift * gl_Position.w;
  vUv = aCorner;
  vFront = center.z;
  vItem = aTile.w;
}`;

    const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform float uCells;
uniform vec2 uInset;
uniform float uAspect;
uniform float uRoundness;
uniform float uGrayscale;
uniform float uDim;
uniform float uReveal;
uniform vec3 uPlaceholder;
uniform vec3 uTone;
in vec2 vUv;
in float vFront;
flat in float vItem;
out vec4 outColor;

void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float corner = clamp(uRoundness, 0.0, 1.0);
  vec2 q = abs(p) - (vec2(uAspect, 1.0) - corner);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  float aa = max(fwidth(d), 0.0001);
  float mask = 1.0 - smoothstep(-aa, aa, d);
  float alpha = mask * smoothstep(0.02, 0.4, vFront) * uReveal;
  if (alpha < 0.002) discard;
  int idx = int(floor(vItem + 0.5));
  int cells = max(int(floor(uCells + 0.5)), 1);
  vec2 cell = vec2(float(idx % cells), float(idx / cells));
  vec2 local = vec2(vUv.x, -vUv.y) * 0.5 + 0.5;
  vec4 sampled = texture(uAtlas, (cell + uInset + local * (vec2(1.0) - 2.0 * uInset)) / uCells);
  vec3 color = mix(uPlaceholder, sampled.rgb, sampled.a);
  float focus = smoothstep(0.93, 0.997, vFront);
  float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, vec3(gray), uGrayscale * (1.0 - focus));
  color = mix(color, uTone, uDim * (1.0 - focus));
  outColor = vec4(color * alpha, alpha);
}`;

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };

    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    const uniforms = {};
    [
      'uOrientation', 'uProjection', 'uCamera', 'uRadius', 'uTileRadius', 'uAspect',
      'uSpin', 'uStretch', 'uShift', 'uAtlas', 'uCells', 'uInset',
      'uRoundness', 'uGrayscale', 'uDim', 'uReveal', 'uPlaceholder', 'uTone'
    ].forEach(name => { uniforms[name] = gl.getUniformLocation(program, name); });

    const clampVal = (v, min, max) => Math.min(max, Math.max(min, v));
    const GRID = 12;
    const RADIUS = 2;
    const FOV = (30 * Math.PI) / 180;
    const FRONT = [0, 0, 1];
    const s = {
      count: Math.min(Math.max(Math.round(options.count ?? 140), 12), 260),
      tileSize: options.tileSize ?? 0.63,
      tileAspect: clampVal(options.tileAspect ?? 1, 0.5, 2.5),
      roundness: options.roundness ?? 0.2,
      zoom: options.zoom ?? 1.65,
      pullBack: options.pullBack ?? 1,
      stretch: options.stretch ?? 0.6,
      inertia: options.inertia ?? 0.6,
      autoplay: options.autoplay ?? 3,
      grayscale: options.grayscale ?? true,
      dim: options.dim ?? 0.5,
      intro: options.intro ?? true
    };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const normalize = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const quatMultiply = (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
    const quatAxisAngle = (axis, angle) => { const sn = Math.sin(angle / 2); return [axis[0] * sn, axis[1] * sn, axis[2] * sn, Math.cos(angle / 2)]; };
    const quatNormalize = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
    const rotate = (q, v) => {
      const t = cross(q, v).map(val => val * 2);
      const u = cross(q, t);
      return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
    };

    const corners = [];
    const indices = [];
    for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) corners.push((x / GRID) * 2 - 1, (y / GRID) * 2 - 1);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      const i = y * (GRID + 1) + x;
      indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1);
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const cornerBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    const cornerLoc = gl.getAttribLocation(program, 'aCorner');
    gl.enableVertexAttribArray(cornerLoc);
    gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const tileBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
    const tileLoc = gl.getAttribLocation(program, 'aTile');
    gl.enableVertexAttribArray(tileLoc);
    gl.vertexAttribPointer(tileLoc, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(tileLoc, 1);
    gl.bindVertexArray(null);

    const atlasTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(uniforms.uAtlas, 0);

    const cellH = s.tileAspect > 1.2 ? 360 : 512;
    const cellW = Math.round(cellH * s.tileAspect);
    const atlas = { canvas: document.createElement('canvas'), cells: Math.ceil(Math.sqrt(items.length)), cellW, cellH, dirty: false };
    atlas.canvas.width = atlas.cells * atlas.cellW;
    atlas.canvas.height = atlas.cells * atlas.cellH;
    const atlasCtx = atlas.canvas.getContext('2d');

    const drawTileArt = (index, img) => {
      if (!atlasCtx) return;
      const item = items[index];
      const cw = atlas.cellW;
      const ch = atlas.cellH;
      const x = (index % atlas.cells) * cw;
      const y = Math.floor(index / atlas.cells) * ch;
      atlasCtx.save();
      atlasCtx.beginPath();
      atlasCtx.rect(x, y, cw, ch);
      atlasCtx.clip();

      atlasCtx.imageSmoothingEnabled = true;
      atlasCtx.imageSmoothingQuality = 'high';

      if (img && img.naturalWidth > 0) {
        const sc = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
        const w = img.naturalWidth * sc;
        const h = img.naturalHeight * sc;
        atlasCtx.globalAlpha = 1;
        atlasCtx.drawImage(img, x + (cw - w) / 2, y + (ch - h) / 2, w, h);

        atlasCtx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        atlasCtx.lineWidth = 2;
        atlasCtx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      } else {
        const grad = atlasCtx.createLinearGradient(x, y, x + cw, y + ch);
        grad.addColorStop(0, item.c1 || '#0A1B3D');
        grad.addColorStop(1, item.c2 || '#1D4ED8');
        atlasCtx.fillStyle = grad;
        atlasCtx.fillRect(x, y, cw, ch);

        atlasCtx.fillStyle = '#FFFFFF';
        atlasCtx.font = '700 32px "Plus Jakarta Sans", sans-serif';
        const words = (item.title || '').split(' ');
        let line = '';
        let ly = y + ch - 84;
        words.forEach(word => {
          const test = line ? `${line} ${word}` : word;
          if (atlasCtx.measureText(test).width > cw - 64) {
            atlasCtx.fillText(line, x + 32, ly);
            line = word;
            ly += 38;
          } else {
            line = test;
          }
        });
        if (line) atlasCtx.fillText(line, x + 32, ly);

        atlasCtx.fillStyle = '#60A5FA';
        atlasCtx.fillRect(x + 32, y + ch - 32, 72, 4);
      }

      atlasCtx.restore();
      atlas.dirty = true;
    };

    const uploadAtlas = () => {
      atlas.dirty = false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    items.forEach((_, idx) => drawTileArt(idx, null));
    uploadAtlas();
    items.forEach((item, idx) => {
      if (!item.image) return;
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => { drawTileArt(idx, im); wake(); };
      im.src = item.image;
    });

    const golden = Math.PI * (3 - Math.sqrt(5));
    const tiles = Array.from({ length: s.count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / s.count;
      const ring = Math.sqrt(1 - y * y);
      return [Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring];
    });
    const assign = new Array(s.count).fill(-1);
    const usage = new Array(items.length).fill(0);
    tiles.forEach((tile, i) => {
      const near = tiles.map((o, j) => [j === i ? -2 : dot(tile, o), j]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([, j]) => assign[j]);
      let pick = -1;
      for (let k = 0; k < items.length; k++) {
        const cand = (i + k) % items.length;
        if (near.includes(cand)) continue;
        if (pick < 0 || usage[cand] < usage[pick]) pick = cand;
      }
      if (pick < 0) pick = i % items.length;
      assign[i] = pick;
      usage[pick] += 1;
    });
    const tileData = new Float32Array(s.count * 4);
    tiles.forEach((tile, i) => tileData.set([tile[0], tile[1], tile[2], assign[i]], i * 4));
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, tileData, gl.STATIC_DRAW);

    const state = {
      width: 1,
      height: 1,
      orientation: quatNormalize([0.08, -0.3, 0, 1]),
      axis: [0, 1, 0],
      speed: s.intro ? 2.4 : 0,
      camera: 0,
      target: -1,
      front: 0,
      shown: -1,
      moving: true,
      reveal: 1,
      hovered: false,
      focused: false,
      idle: 0,
      settle: 0,
      tilePx: 0,
      layout: 'side',
      shift: 0
    };

    const setInfo = idx => {
      const current = items[idx % items.length];
      if (!current) return;
      titleEl.textContent = current.title || '';
      descEl.textContent = current.description || '';
      actionBtn.setAttribute('aria-label', `Select ${current.title}`);
    };
    setInfo(0);

    const tileRadius = () => 0.5 * RADIUS * Math.sqrt((4 * Math.PI) / s.count) * s.tileSize;
    const restDistance = () => {
      const rH = tileRadius();
      const halfFov = Math.tan(FOV / 2);
      const aspect = state.width / Math.max(1, state.height);
      const fitH = rH / (0.42 * s.zoom * halfFov);
      const fitW = (rH * s.tileAspect) / (0.68 * s.zoom * halfFov * aspect);
      return RADIUS + Math.max(fitH, fitW);
    };
    const measure = () => {
      const rest = restDistance();
      const radiusY = (tileRadius() / ((rest - RADIUS) * Math.tan(FOV / 2))) * (state.height / 2);
      const radiusX = radiusY * s.tileAspect;
      const rounded = Math.round(radiusX);
      if (rounded !== state.tilePx) {
        state.tilePx = rounded;
        container.style.setProperty('--infinite-menu-tile', `${rounded}px`);
      }
      const mode = state.width / 2 - radiusX < 140 ? 'stacked' : 'side';
      if (mode !== state.layout) {
        state.layout = mode;
        infoEl.dataset.layout = mode;
      }
    };

    const nearest = () => {
      let best = 0;
      let bestZ = -2;
      for (let i = 0; i < tiles.length; i++) {
        const z = rotate(state.orientation, tiles[i])[2];
        if (z > bestZ) { bestZ = z; best = i; }
      }
      return best;
    };

    const neighbor = (from, dir) => {
      const origin = rotate(state.orientation, tiles[from]);
      let best = -1;
      let bestScore = Infinity;
      for (let i = 0; i < tiles.length; i++) {
        if (i === from) continue;
        const c = rotate(state.orientation, tiles[i]);
        if (c[2] < 0) continue;
        const dx = c[0] - origin[0];
        const dy = c[1] - origin[1];
        const len = Math.hypot(dx, dy);
        if (len < 0.0001) continue;
        const align = (dx * dir[0] + dy * dir[1]) / len;
        if (align < 0.55) continue;
        const score = len * (2.2 - align);
        if (score < bestScore) { bestScore = score; best = i; }
      }
      return best;
    };

    const goTo = idx => {
      if (idx < 0) return;
      state.target = idx;
      state.speed = 0;
      state.idle = 0;
      wake();
    };

    const pick = (cx, cy) => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / Math.max(1, rect.height);
      const span = Math.tan(FOV / 2);
      const x = (((cx - rect.left) / rect.width) * 2 - 1) * aspect;
      const y = 1 - ((cy - rect.top) / rect.height) * 2 - state.shift;
      const rad = tileRadius();
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < tiles.length; i++) {
        const c = rotate(state.orientation, tiles[i]);
        if (c[2] < 0.2) continue;
        const depth = state.camera - c[2] * RADIUS;
        const sx = (c[0] * RADIUS) / (depth * span);
        const sy = (c[1] * RADIUS) / (depth * span);
        const reach = (rad * (0.5 + 0.5 * c[2])) / (depth * span);
        const d = Math.hypot((sx - x) / s.tileAspect, sy - y);
        if (d < reach && d < bestD) { bestD = d; best = i; }
      }
      return best;
    };

    const activate = idx => {
      const itemIndex = (assign[idx] ?? 0) % items.length;
      const current = items[itemIndex];
      if (options.onItemClick) options.onItemClick(current, itemIndex);
    };

    const drag = { active: false, id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, start: 0 };
    let raf = 0;
    let timer = 0;
    let last = 0;
    let visible = false;

    const render = () => {
      const aspect = state.width / Math.max(1, state.height);
      const f = 1 / Math.tan(FOV / 2);
      const near = 0.05;
      const far = 50;
      const projection = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      const [qx, qy, qz, qw] = state.orientation;
      gl.uniform4f(uniforms.uOrientation, qx, qy, qz, qw);
      gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
      gl.uniform1f(uniforms.uCamera, state.camera || restDistance());
      gl.uniform1f(uniforms.uRadius, RADIUS);
      gl.uniform1f(uniforms.uTileRadius, tileRadius());
      gl.uniform1f(uniforms.uAspect, s.tileAspect);
      gl.uniform4f(uniforms.uSpin, state.axis[0], state.axis[1], state.axis[2], state.speed);
      gl.uniform1f(uniforms.uStretch, s.stretch);
      gl.uniform1f(uniforms.uShift, state.shift);
      gl.uniform1f(uniforms.uCells, atlas.cells);
      gl.uniform2f(uniforms.uInset, 2 / atlas.cellW, 2 / atlas.cellH);
      gl.uniform1f(uniforms.uRoundness, s.roundness);
      gl.uniform1f(uniforms.uGrayscale, s.grayscale ? 1 : 0);
      gl.uniform1f(uniforms.uDim, s.dim * (0.45 + 0.55 * state.settle));
      gl.uniform1f(uniforms.uReveal, state.reveal);
      gl.uniform3f(uniforms.uPlaceholder, 0.07, 0.06, 0.09);
      gl.uniform3f(uniforms.uTone, 0.04, 0.03, 0.06);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, tiles.length);
      gl.bindVertexArray(null);
    };

    const frame = now => {
      raf = 0;
      if (!visible) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (atlas.dirty) uploadAtlas();
      const minSide = Math.min(state.width, state.height);

      if (drag.active) {
        if (drag.dx || drag.dy) {
          const len = Math.hypot(drag.dx, drag.dy);
          const angle = (len / Math.max(1, minSide)) * 2.6;
          const axis = normalize([drag.dy, drag.dx, 0]);
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(axis, angle), state.orientation));
          const blend = 1 - Math.exp(-dt * 30);
          state.axis = normalize(state.axis.map((val, i) => val + (axis[i] - val) * blend));
          state.speed += (angle / dt - state.speed) * blend;
          drag.dx = 0;
          drag.dy = 0;
        } else {
          state.speed *= Math.exp(-dt * 14);
        }
      } else {
        if (state.speed > 0.0005) {
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(state.axis, state.speed * dt), state.orientation));
          state.speed *= Math.exp(-dt * (6 - 5 * s.inertia));
        } else {
          state.speed = 0;
        }
        const goal = state.target >= 0 ? state.target : nearest();
        const cur = rotate(state.orientation, tiles[goal]);
        const angle = Math.acos(clampVal(dot(cur, FRONT), -1, 1));
        const pull = clampVal(1 - state.speed / 1.4, 0, 1);
        if (angle > 0.0002 && pull > 0) {
          const axis = cross(cur, FRONT);
          const step = angle * (1 - Math.exp(-dt * (state.target >= 0 ? 6 : 8))) * pull;
          if (Math.hypot(axis[0], axis[1], axis[2]) > 1e-6) {
            state.orientation = quatNormalize(quatMultiply(quatAxisAngle(normalize(axis), step), state.orientation));
          }
        } else if (state.target >= 0 && state.speed === 0) {
          state.target = -1;
        }
        state.front = goal;
      }

      const settledAngle = Math.acos(clampVal(rotate(state.orientation, tiles[state.front])[2], -1, 1));
      const moving = drag.active || state.speed > 0.08 || settledAngle > 0.01;
      if (moving !== state.moving) {
        state.moving = moving;
        infoEl.dataset.moving = moving ? 'true' : 'false';
      }
      state.settle += ((moving ? 0 : 1) - state.settle) * (1 - Math.exp(-dt * (moving ? 10 : 3)));
      if (!moving) {
        const idx = (assign[state.front] ?? 0) % items.length;
        if (idx !== state.shown) {
          state.shown = idx;
          setInfo(idx);
        }
      }

      const rest = restDistance();
      const pullAmount = clampVal(drag.active ? 1 : state.speed / 2.2, 0, 1);
      const target = rest + s.pullBack * pullAmount * RADIUS * 1.25;
      if (!state.camera) state.camera = target;
      state.camera += (target - state.camera) * (1 - Math.exp(-dt * 4.5));

      if (s.autoplay > 0 && !moving && !state.hovered && !state.focused) {
        state.idle += dt;
        if (state.idle >= s.autoplay) {
          state.idle = 0;
          goTo(neighbor(state.front, [1, 0]));
        }
      } else {
        state.idle = 0;
      }

      measure();
      const shiftTarget = state.layout === 'stacked' ? Math.min(0.3, 72 / Math.max(1, state.height)) : 0;
      state.shift += (shiftTarget - state.shift) * (1 - Math.exp(-dt * 6));
      render();

      const busy = moving || Math.abs(target - state.camera) > 0.001 || Math.abs((moving ? 0 : 1) - state.settle) > 0.002 || atlas.dirty;
      if (busy) raf = requestAnimationFrame(frame);
      else {
        last = 0;
        if (s.autoplay > 0 && !state.hovered && !state.focused) {
          clearTimeout(timer);
          timer = setTimeout(wake, Math.max(50, (s.autoplay - state.idle) * 1000));
        }
      }
    };

    const wake = () => {
      clearTimeout(timer);
      if (raf || !visible) return;
      raf = requestAnimationFrame(frame);
    };

    actionBtn.addEventListener('click', () => activate(state.front));
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      drag.active = true; drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
      drag.dx = 0; drag.dy = 0; drag.moved = 0; drag.start = performance.now();
      state.target = -1;
      wake();
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag.active || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.dx += dx; drag.dy += dy; drag.moved += Math.hypot(dx, dy);
      wake();
    });
    const endPointer = e => {
      if (!drag.active || e.pointerId !== drag.id) return;
      drag.active = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
      if (drag.moved < 6 && performance.now() - drag.start < 450) {
        const index = pick(e.clientX, e.clientY);
        if (index >= 0 && index === state.front) activate(index);
        else if (index >= 0) goTo(index);
      }
      wake();
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    container.addEventListener('keydown', e => {
      const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      if (dirs[e.key]) {
        e.preventDefault();
        goTo(neighbor(state.target >= 0 ? state.target : state.front, dirs[e.key]));
      }
    });
    container.addEventListener('pointerenter', () => { state.hovered = true; });
    container.addEventListener('pointerleave', () => { state.hovered = false; wake(); });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = Math.max(1, container.clientWidth);
      state.height = Math.max(1, container.clientHeight);
      canvas.width = Math.round(state.width * dpr);
      canvas.height = Math.round(state.height * dpr);
      if (visible) {
        render();
        wake();
      }
    };
    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) { last = 0; render(); wake(); }
    }, { rootMargin: '220px 0px' }).observe(container);
    resize();
    return { goTo };
  };

  /* ========================================================================
     7. CUBES (React Bits WebGL2 Instanced 3D Cube Grid for #edutech)
     ======================================================================== */
  window.initCubes = function initCubes(container, options = {}) {
    if (!container) return null;
    const canvas = container.querySelector('.cubes-canvas');
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
      stencil: false
    });
    if (!canvas || !gl) return null;

    const VERTEX = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
in vec2 aCenter;
in vec4 aRotation;
in vec2 aState;
uniform mat4 uProjection;
uniform float uSize;
out vec3 vNormal;
out vec2 vUv;
out float vFlash;

vec3 turn(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
  vec3 local = turn(aRotation, aPosition * uSize * aState.y);
  vNormal = turn(aRotation, aNormal);
  vUv = aUv;
  vFlash = aState.x;
  gl_Position = uProjection * vec4(vec3(aCenter, 0.0) + local, 1.0);
}`;

    const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUv;
in float vFlash;
uniform vec3 uFace;
uniform vec3 uEdge;
uniform vec3 uRipple;
uniform vec3 uLight;
uniform float uShading;
uniform float uEdgeWidth;
uniform float uStyle;
uniform float uMarks;
uniform float uOpacity;
out vec4 outColor;

void main() {
  vec2 span = max(fwidth(vUv), vec2(0.00001));
  vec2 border = min(vUv, 1.0 - vUv) / span;
  bool vertical = border.x < border.y;
  float distance = min(border.x, border.y);
  float halfWidth = uEdgeWidth * 0.5;
  float cover = 1.0 - smoothstep(halfWidth - 0.5, halfWidth + 0.5, distance);
  float along = vertical ? vUv.y : vUv.x;
  float phase = along * uMarks;
  float step = max(vertical ? span.y : span.x, 0.00001) * uMarks;
  float offset = abs(fract(phase + 0.5) - 0.5);
  if (uStyle > 0.5 && uStyle < 1.5) {
    cover *= 1.0 - smoothstep(0.25 - step, 0.25 + step, offset);
  } else if (uStyle > 1.5 && uStyle < 2.5) {
    float radius = max(uEdgeWidth * 0.9, 1.0);
    float dot = length(vec2(offset / step, distance));
    cover = 1.0 - smoothstep(radius - 0.75, radius + 0.75, dot);
  } else if (uStyle > 2.5) {
    cover = 0.0;
  }
  vec3 normal = normalize(vNormal);
  cover *= smoothstep(0.06, 0.28, abs(normal.z));
  float side = clamp(1.0 - normal.z, 0.0, 1.0);
  float toward = clamp(0.6 + 0.6 * dot(normalize(normal.xy + vec2(0.00001)), normalize(uLight.xy)), 0.0, 1.0);
  vec3 face = mix(uFace, uEdge, side * mix(0.12, 0.42, toward) * uShading);
  face = mix(face, uRipple, vFlash * 0.22);
  vec3 edge = mix(uEdge, uRipple, vFlash);
  vec3 color = mix(face, edge, cover);
  float alpha = mix(uOpacity, 1.0, cover);
  outColor = vec4(color * alpha, alpha);
}`;

    const FACES = [
      [0, 0, 1, 1, 0, 0, 0, 1, 0],
      [0, 0, -1, -1, 0, 0, 0, 1, 0],
      [1, 0, 0, 0, 0, -1, 0, 1, 0],
      [-1, 0, 0, 0, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 0, 0, 0, -1],
      [0, -1, 0, 1, 0, 0, 0, 0, 1]
    ];

    const buildCube = () => {
      const vertices = [];
      const indices = [];
      FACES.forEach(([nx, ny, nz, ux, uy, uz, vx, vy, vz], face) => {
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1]
        ].forEach(([u, v]) => {
          vertices.push(
            nx * 0.5 + (u - 0.5) * ux + (v - 0.5) * vx,
            ny * 0.5 + (u - 0.5) * uy + (v - 0.5) * vy,
            nz * 0.5 + (u - 0.5) * uz + (v - 0.5) * vz,
            nx,
            ny,
            nz,
            u,
            v
          );
        });
        const base = face * 4;
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      });
      return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
    };

    const STYLES = { solid: 0, dashed: 1, dotted: 2, none: 3 };
    const INTRO_SECONDS = 1.1;
    const clampVal = (value, min, max) => Math.min(max, Math.max(min, value));

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };

    const link = () => {
      const vertex = compile(gl.VERTEX_SHADER, VERTEX);
      const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      const program = gl.createProgram();
      if (!vertex || !fragment || !program) return null;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      ['aPosition', 'aNormal', 'aUv', 'aCenter', 'aRotation', 'aState'].forEach((name, index) =>
        gl.bindAttribLocation(program, index, name)
      );
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const uniforms = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      return { program, uniforms };
    };

    const toRotation = (rx, ry, out, offset) => {
      const angle = Math.hypot(rx, ry);
      if (angle < 0.000001) {
        out[offset] = 0;
        out[offset + 1] = 0;
        out[offset + 2] = 0;
        out[offset + 3] = 1;
        return;
      }
      const s = Math.sin(angle / 2) / angle;
      out[offset] = rx * s;
      out[offset + 1] = ry * s;
      out[offset + 2] = 0;
      out[offset + 3] = Math.cos(angle / 2);
    };

    const multiply = (a, b, out, offset) => {
      const [ax, ay, az, aw] = a;
      const [bx, by, bz, bw] = b;
      out[offset] = aw * bx + ax * bw + ay * bz - az * by;
      out[offset + 1] = aw * by - ax * bz + ay * bw + az * bx;
      out[offset + 2] = aw * bz + ax * by - ay * bx + az * bw;
      out[offset + 3] = aw * bw - ax * bx - ay * by - az * bz;
    };

    const projection = (width, height, scale, perspective) => {
      const halfWidth = width / 2 / scale;
      const halfHeight = height / 2 / scale;
      const depth = Math.max(halfWidth, halfHeight) * 4 + 4;
      if (perspective <= 0.001) {
        return new Float32Array([1 / halfWidth, 0, 0, 0, 0, 1 / halfHeight, 0, 0, 0, 0, -1 / depth, 0, 0, 0, 0, 1]);
      }
      const fov = ((8 + perspective * 52) * Math.PI) / 180;
      const distance = halfHeight / Math.tan(fov / 2);
      const near = Math.max(0.1, distance - depth);
      const far = distance + depth;
      const f = 1 / Math.tan(fov / 2);
      const aspect = halfWidth / halfHeight;
      return new Float32Array([
        f / aspect,
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        0,
        0,
        (far + near) / (near - far),
        -1,
        0,
        0,
        (2 * far * near) / (near - far) - ((far + near) / (near - far)) * distance,
        distance
      ]);
    };

    const shader = link();
    if (!shader) return null;

    const cube = buildCube();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, cube.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.indices, gl.STATIC_DRAW);
    const instanceBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
    [
      [3, 2, 0],
      [4, 4, 8],
      [5, 2, 24]
    ].forEach(([location, size, offset]) => {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset);
      gl.vertexAttribDivisor(location, 1);
    });

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const colorCache = new Map();
    const toRgb = value => {
      if (colorCache.has(value)) return colorCache.get(value);
      let rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#ffffff';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
        rgb = [r / 255, g / 255, b / 255];
      }
      colorCache.set(value, rgb);
      return rgb;
    };

    const s = {
      gridSize: Math.round(clampVal(options.gridSize ?? 10, 1, 40)),
      gap: clampVal(options.gap ?? 0.18, 0, 0.9),
      faceColor: String(options.faceColor ?? '#120F17'),
      edgeColor: String(options.edgeColor ?? '#ffffff'),
      edgeWidth: Math.max(0, options.edgeWidth ?? 1),
      edgeStyle: options.edgeStyle ?? 'solid',
      faceOpacity: clampVal(options.faceOpacity ?? 1, 0, 1),
      shading: Math.max(0, options.shading ?? 0.6),
      maxAngle: options.maxAngle ?? 45,
      radius: Math.max(0.5, options.radius ?? 3),
      speed: Math.max(0.05, options.speed ?? 1),
      bounce: clampVal(options.bounce ?? 0.4, 0, 1),
      brush: Math.max(0, options.brush ?? 1),
      perspective: clampVal(options.perspective ?? 0, 0, 1),
      autoAnimate: options.autoAnimate ?? true,
      rippleOnClick: options.rippleOnClick ?? true,
      rippleColor: String(options.rippleColor ?? '#ffffff'),
      rippleSpeed: Math.max(0.05, options.rippleSpeed ?? 1),
      intro: options.intro ?? true,
      paused: options.paused ?? false,
      dpr: options.dpr,
      fillViewport: options.fillViewport ?? false
    };

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const view = { width: 1, height: 1, ratio: 1, scale: 1 };
    const pointer = { x: 0, y: 0, inside: false, moved: 0 };
    const cursor = { x: 0, y: 0, vx: 0, vy: 0, weight: 0, primed: false };
    const grid = { cols: 0, rows: 0, count: 0 };
    let rx = new Float32Array(0);
    let ry = new Float32Array(0);
    let wx = new Float32Array(0);
    let wy = new Float32Array(0);
    let glow = new Float32Array(0);
    const rings = [];
    let delays = new Float32Array(0);
    let instances = new Float32Array(0);
    let clock = 0;
    let introClock = s.intro && !reduce ? 0 : 99;
    let raf = 0;
    let last = 0;
    let visible = false;

    const allocate = (cols, rows) => {
      if (grid.cols === cols && grid.rows === rows) return;
      grid.cols = cols;
      grid.rows = rows;
      grid.count = cols * rows;
      rx = new Float32Array(grid.count);
      ry = new Float32Array(grid.count);
      wx = new Float32Array(grid.count);
      wy = new Float32Array(grid.count);
      glow = new Float32Array(grid.count);
      delays = new Float32Array(grid.count);
      instances = new Float32Array(grid.count * 8);
      const centerX = (cols - 1) / 2;
      const centerY = (rows - 1) / 2;
      const norm = Math.max(1, Math.min(cols, rows) / 2);
      for (let i = 0; i < grid.count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        delays[i] = Math.hypot(col - centerX, row - centerY) / norm;
      }
    };

    const cellOf = i => {
      const centerX = (grid.cols - 1) / 2;
      const centerY = (grid.rows - 1) / 2;
      return [(i % grid.cols) - centerX, centerY - Math.floor(i / grid.cols)];
    };

    const toWorld = (x, y) => [(x - view.width / 2) / view.scale, (view.height / 2 - y) / view.scale];

    const ripple = (x, y) => {
      if (!s.rippleOnClick || reduce) return;
      const [ox, oy] = toWorld(x, y);
      rings.push({ x: ox, y: oy, born: clock });
      if (rings.length > 6) rings.shift();
      wake();
    };

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!grid.count) return;

      gl.useProgram(shader.program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, instances, gl.DYNAMIC_DRAW);
      const u = shader.uniforms;
      gl.uniformMatrix4fv(u.uProjection, false, projection(view.width, view.height, view.scale, s.perspective));
      gl.uniform1f(u.uSize, 1 - s.gap);
      gl.uniform3fv(u.uFace, toRgb(s.faceColor));
      gl.uniform3fv(u.uEdge, toRgb(s.edgeColor));
      gl.uniform3fv(u.uRipple, toRgb(s.rippleColor));
      const light = [-0.42, 0.55, 0.72];
      const length = Math.hypot(...light);
      gl.uniform3f(u.uLight, light[0] / length, light[1] / length, light[2] / length);
      gl.uniform1f(u.uShading, s.shading);
      gl.uniform1f(u.uEdgeWidth, s.edgeWidth * view.ratio);
      gl.uniform1f(u.uStyle, STYLES[s.edgeStyle] ?? 0);
      const cubePixels = (1 - s.gap) * view.scale;
      const spacing = s.edgeStyle === 'dotted' ? Math.max(4, s.edgeWidth * 4) : Math.max(6, s.edgeWidth * 6);
      gl.uniform1f(u.uMarks, Math.max(1, Math.round(cubePixels / spacing)));
      gl.uniform1f(u.uOpacity, s.faceOpacity);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (s.faceOpacity >= 0.999) {
        gl.depthMask(true);
        gl.cullFace(gl.BACK);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, grid.count);
      } else {
        gl.depthMask(false);
        gl.cullFace(gl.FRONT);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, grid.count);
        gl.cullFace(gl.BACK);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, grid.count);
        gl.depthMask(true);
      }
    };

    const step = dt => {
      clock += dt;
      if (introClock < 99) introClock += dt;

      const live = s.autoAnimate && !reduce && (!pointer.inside || clock - pointer.moved > 3);
      let goalX = cursor.x;
      let goalY = cursor.y;
      let engaged = false;
      if (pointer.inside && clock - pointer.moved <= 3) {
        [goalX, goalY] = toWorld(pointer.x, pointer.y);
        engaged = true;
      } else if (live) {
        const reachX = grid.cols * 0.42;
        const reachY = grid.rows * 0.42;
        goalX = Math.sin(clock * 0.37) * reachX * Math.cos(clock * 0.11);
        goalY = Math.sin(clock * 0.53 + 1.2) * reachY;
        engaged = true;
      }
      if (!cursor.primed && engaged) {
        cursor.x = goalX;
        cursor.y = goalY;
        cursor.primed = true;
      }
      const follow = 1 - Math.exp(-dt * 18);
      const prevX = cursor.x;
      const prevY = cursor.y;
      cursor.x += (goalX - cursor.x) * follow;
      cursor.y += (goalY - cursor.y) * follow;
      const blend = 1 - Math.exp(-dt * 10);
      cursor.vx += ((cursor.x - prevX) / Math.max(dt, 0.001) - cursor.vx) * blend;
      cursor.vy += ((cursor.y - prevY) / Math.max(dt, 0.001) - cursor.vy) * blend;
      cursor.weight += ((engaged ? 1 : 0) - cursor.weight) * (1 - Math.exp(-dt * (engaged ? 6 : 2.5)));

      const stiffness = 160 * s.speed * s.speed;
      const damping = 2 * (1 - 0.82 * s.bounce) * Math.sqrt(stiffness);
      const maxAngle = (s.maxAngle * Math.PI) / 180;
      const lift = 0.8;
      const travel = 8 * s.rippleSpeed;
      const fade = Math.exp(-dt * 3.2);
      const maxSpan = Math.max(grid.cols, grid.rows);
      const reachLimit = maxSpan * 1.5 + 2;
      for (let k = rings.length - 1; k >= 0; k--) {
        if ((clock - rings[k].born) * travel > reachLimit) rings.splice(k, 1);
      }
      const speedNow = Math.hypot(cursor.vx, cursor.vy);
      const sweepX = speedNow > 0.0001 ? -cursor.vy / speedNow : 0;
      const sweepY = speedNow > 0.0001 ? cursor.vx / speedNow : 0;
      const sweep = reduce ? 0 : Math.min(speedNow, 40) * s.brush * 1.6;
      let moving = false;

      for (let i = 0; i < grid.count; i++) {
        const [cx, cy] = cellOf(i);
        const dx = cx - cursor.x;
        const dy = cy - cursor.y;
        const distance = Math.hypot(dx, dy);
        const t = distance / s.radius;
        const falloff = t < 1 ? (1 - t * t) * (1 - t * t) * cursor.weight : 0;
        let targetX = 0;
        let targetY = 0;
        if (falloff > 0 && distance > 0.0001) {
          const tilt = maxAngle * falloff * (distance / Math.hypot(distance, lift));
          targetX = (dy / distance) * tilt;
          targetY = (-dx / distance) * tilt;
        }
        if (falloff > 0 && sweep > 0) {
          wx[i] += sweepX * sweep * falloff * dt * 4;
          wy[i] += sweepY * sweep * falloff * dt * 4;
        }
        glow[i] *= fade;
        for (let k = 0; k < rings.length; k++) {
          const ring = rings[k];
          const ox = cx - ring.x;
          const oy = cy - ring.y;
          const reach = Math.hypot(ox, oy);
          const now = (clock - ring.born) * travel;
          if (reach > now || reach <= now - travel * dt || reach < 0.0001) continue;
          const strength = Math.exp(-reach / (maxSpan * 0.65));
          wx[i] -= (oy / reach) * 13 * strength;
          wy[i] += (ox / reach) * 13 * strength;
          glow[i] = Math.max(glow[i], strength);
        }
        if (glow[i] > 0.01) moving = true;
        if (reduce) {
          rx[i] = targetX;
          ry[i] = targetY;
          wx[i] = 0;
          wy[i] = 0;
        } else {
          wx[i] += (stiffness * (targetX - rx[i]) - damping * wx[i]) * dt;
          wy[i] += (stiffness * (targetY - ry[i]) - damping * wy[i]) * dt;
          rx[i] += wx[i] * dt;
          ry[i] += wy[i] * dt;
        }
        if (
          Math.abs(targetX - rx[i]) + Math.abs(targetY - ry[i]) > 0.0005 ||
          Math.abs(wx[i]) + Math.abs(wy[i]) > 0.0005
        ) {
          moving = true;
        }

        let grow = 1;
        let tumble = 0;
        if (introClock < 99) {
          const local = clampVal((introClock - delays[i] * 0.55) / INTRO_SECONDS, 0, 1);
          const eased = 1 - Math.pow(1 - local, 3);
          grow = eased;
          tumble = (1 - eased) * (Math.PI / 2);
          if (local < 1) moving = true;
        }

        const tilt = [0, 0, 0, 1];
        toRotation(rx[i], ry[i], tilt, 0);
        const turn = [Math.sin(tumble / 2), 0, 0, Math.cos(tumble / 2)];
        const base = i * 8;
        instances[base] = cx;
        instances[base + 1] = cy;
        multiply(tilt, turn, instances, base + 2);
        instances[base + 6] = glow[i];
        instances[base + 7] = grow;
      }
      if (introClock >= INTRO_SECONDS + 0.6 && introClock < 99) introClock = 99;
      return (
        moving ||
        live ||
        rings.length > 0 ||
        (engaged && speedNow > 0.01) ||
        Math.abs((engaged ? 1 : 0) - cursor.weight) > 0.002
      );
    };

    const frame = now => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const active = s.paused ? false : step(dt);
      render();
      if (active) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      view.ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      view.width = width;
      view.height = height;
      let cols = s.gridSize;
      let rows = s.gridSize;
      if (s.fillViewport) {
        if (width >= height) {
          rows = s.gridSize;
          view.scale = height / (rows + 0.4);
          cols = Math.min(48, Math.max(rows, Math.ceil(width / Math.max(1, view.scale)) + 2));
        } else {
          cols = Math.max(5, Math.round(s.gridSize * 0.75));
          view.scale = width / (cols + 0.4);
          rows = Math.min(48, Math.max(cols, Math.ceil(height / Math.max(1, view.scale)) + 2));
        }
      } else {
        view.scale = Math.min(width, height) / (s.gridSize + 0.9);
      }
      canvas.width = Math.max(1, Math.round(width * view.ratio));
      canvas.height = Math.max(1, Math.round(height * view.ratio));
      allocate(cols, rows);
      step(0);
      render();
      wake();
    };

    const hitTarget = container.closest('section') || container;

    const onPointerMove = event => {
      const rect = container.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      if (pointer.inside) pointer.moved = clock;
      wake();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      wake();
    };

    const onPointerDown = event => {
      if (event.target?.closest?.('a, button')) return;
      const rect = container.getBoundingClientRect();
      if (
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      ) {
        ripple(event.clientX - rect.left, event.clientY - rect.top);
      }
    };

    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        last = 0;
        step(0.016);
        render();
        wake();
      }
    }, { rootMargin: '220px 0px' }).observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    hitTarget.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', () => { last = 0; wake(); });
    resize();
    return { wake };
  };

  /* ========================================================================
     9. BORDERGLOW CARDS FOR RESEARCH & INNOVATION (REACT BITS)
     ======================================================================== */
  window.initBorderGlow = function initBorderGlow(selectorOrElements, options = {}) {
    const elements =
      typeof selectorOrElements === 'string'
        ? Array.from(document.querySelectorAll(selectorOrElements))
        : Array.isArray(selectorOrElements)
          ? selectorOrElements
          : selectorOrElements instanceof Element
            ? [selectorOrElements]
            : Array.from(selectorOrElements || []);
    if (!elements.length) return [];

    const edgeSensitivity = options.edgeSensitivity ?? 30;
    const glowColor = options.glowColor ?? '40 80 80';
    const backgroundColor = options.backgroundColor ?? '#120F17';
    const borderRadius = options.borderRadius ?? 28;
    const glowRadius = options.glowRadius ?? 40;
    const glowIntensity = options.glowIntensity ?? 1.0;
    const coneSpread = options.coneSpread ?? 25;
    const animated = options.animated ?? false;
    const colors = Array.isArray(options.colors) && options.colors.length ? options.colors : ['#c084fc', '#f472b6', '#38bdf8'];
    const fillOpacity = options.fillOpacity ?? 0.5;

    const parseHSL = hslStr => {
      const match = String(hslStr).match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
      if (!match) return { h: 40, s: 80, l: 80 };
      return { h: parseFloat(match[1]), s: parseFloat(match[2]), l: parseFloat(match[3]) };
    };

    const buildGlowVars = (hslStr, intensity) => {
      const { h, s, l } = parseHSL(hslStr);
      const base = `${h}deg ${s}% ${l}%`;
      const opacities = [100, 60, 50, 40, 30, 20, 10];
      const keys = ['', '-60', '-50', '-40', '-30', '-20', '-10'];
      const vars = {};
      for (let i = 0; i < opacities.length; i++) {
        vars[`--glow-color${keys[i]}`] = `hsl(${base} / ${Math.min(opacities[i] * intensity, 100)}%)`;
      }
      return vars;
    };

    const GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
    const GRADIENT_KEYS = ['--gradient-one', '--gradient-two', '--gradient-three', '--gradient-four', '--gradient-five', '--gradient-six', '--gradient-seven'];
    const COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

    const buildGradientVars = cols => {
      const vars = {};
      for (let i = 0; i < 7; i++) {
        const c = cols[Math.min(COLOR_MAP[i], cols.length - 1)];
        vars[GRADIENT_KEYS[i]] = `radial-gradient(at ${GRADIENT_POSITIONS[i]}, ${c} 0px, transparent 50%)`;
      }
      vars['--gradient-base'] = `linear-gradient(${cols[0]} 0 100%)`;
      return vars;
    };

    const isLightColor = color => {
      const value = String(color).trim().replace('#', '');
      if (!/^[\da-f]{3}([\da-f]{3})?$/i.test(value)) return false;
      const hex = value.length === 3 ? value.split('').map(ch => ch + ch).join('') : value;
      const red = parseInt(hex.slice(0, 2), 16);
      const green = parseInt(hex.slice(2, 4), 16);
      const blue = parseInt(hex.slice(4, 6), 16);
      return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 180;
    };

    const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
    const easeInCubic = x => x * x * x;

    const animateValue = ({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) => {
      const t0 = performance.now() + delay;
      let frame = 0;
      const tick = () => {
        const elapsed = performance.now() - t0;
        const t = Math.max(0, Math.min(elapsed / duration, 1));
        onUpdate(start + (end - start) * ease(t));
        if (t < 1) frame = requestAnimationFrame(tick);
        else if (onEnd) onEnd();
      };
      const timer = setTimeout(() => {
        frame = requestAnimationFrame(tick);
      }, delay);
      return () => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
      };
    };

    const getEdgeProximity = (el, x, y) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      let kx = Infinity;
      let ky = Infinity;
      if (dx !== 0) kx = cx / Math.abs(dx);
      if (dy !== 0) ky = cy / Math.abs(dy);
      return Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
    };

    const getCursorAngle = (el, x, y) => {
      const rect = el.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = x - cx;
      const dy = y - cy;
      if (dx === 0 && dy === 0) return 0;
      const radians = Math.atan2(dy, dx);
      let degrees = radians * (180 / Math.PI) + 90;
      if (degrees < 0) degrees += 360;
      return degrees;
    };

    const glowVars = buildGlowVars(glowColor, glowIntensity);
    const gradVars = buildGradientVars(colors);
    const lightSurface = isLightColor(backgroundColor);

    const sweepCancels = new WeakMap();

    const cancelSweep = card => {
      const active = sweepCancels.get(card);
      if (active) {
        active.forEach(fn => fn());
        sweepCancels.delete(card);
      }
      card.classList.remove('sweep-active');
    };

    const runSweep = card => {
      if (card.dataset.borderGlowSwept === '1') return;
      card.dataset.borderGlowSwept = '1';
      const angleStart = 110;
      const angleEnd = 465;
      card.classList.add('sweep-active');
      card.style.setProperty('--cursor-angle', `${angleStart}deg`);
      const cancels = [
        animateValue({ duration: 500, onUpdate: v => card.style.setProperty('--edge-proximity', String(v)) }),
        animateValue({
          ease: easeInCubic,
          duration: 1500,
          end: 50,
          onUpdate: v => card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`)
        }),
        animateValue({
          ease: easeOutCubic,
          delay: 1500,
          duration: 2250,
          start: 50,
          end: 100,
          onUpdate: v => card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`)
        }),
        animateValue({
          ease: easeInCubic,
          delay: 2500,
          duration: 1500,
          start: 100,
          end: 0,
          onUpdate: v => card.style.setProperty('--edge-proximity', String(v)),
          onEnd: () => card.classList.remove('sweep-active')
        })
      ];
      sweepCancels.set(card, cancels);
    };

    const observer = animated
      ? new IntersectionObserver(
          entries => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                runSweep(entry.target);
                observer.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.2 }
        )
      : null;

    elements.forEach(card => {
      if (!card || card.dataset.borderGlowInit === '1') return;
      card.dataset.borderGlowInit = '1';

      card.classList.add('border-glow-card');
      if (lightSurface) card.classList.add('border-glow-card--light');

      const inner = document.createElement('div');
      inner.className = 'border-glow-inner';
      while (card.firstChild) inner.appendChild(card.firstChild);

      const edgeLight = document.createElement('span');
      edgeLight.className = 'edge-light';
      edgeLight.setAttribute('aria-hidden', 'true');

      card.appendChild(edgeLight);
      card.appendChild(inner);

      card.style.setProperty('--card-bg', backgroundColor);
      card.style.setProperty('--edge-sensitivity', String(edgeSensitivity));
      card.style.setProperty('--border-radius', `${borderRadius}px`);
      card.style.setProperty('--glow-padding', `${glowRadius}px`);
      card.style.setProperty('--cone-spread', String(coneSpread));
      card.style.setProperty('--fill-opacity', String(fillOpacity));
      Object.entries(glowVars).forEach(([k, v]) => card.style.setProperty(k, v));
      Object.entries(gradVars).forEach(([k, v]) => card.style.setProperty(k, v));

      card.addEventListener('pointermove', e => {
        cancelSweep(card);
        card.classList.add('sweep-active');
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const edge = getEdgeProximity(card, x, y);
        const angle = getCursorAngle(card, x, y);
        card.style.setProperty('--edge-proximity', `${(edge * 100).toFixed(3)}`);
        card.style.setProperty('--cursor-angle', `${angle.toFixed(3)}deg`);
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('sweep-active');
      }, { passive: true });

      if (observer) observer.observe(card);
    });

    return elements;
  };

  /* ========================================================================
     10. TARGET CURSOR (REACT BITS SPRING RETICLE)
     ======================================================================== */
  window.initTargetCursor = function initTargetCursor(options = {}) {
    if (window.__targetCursorCleanup) return window.__targetCursorCleanup;

    const CORNER_ANGLES = [0, 90, 180, 270];
    const QUARTER = Math.PI / 2;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return null;

    const s = {
      targetSelector: options.targetSelector ?? '.cursor-target',
      cursorColor: options.cursorColor ?? '#ffffff',
      cursorColorOnTarget: options.cursorColorOnTarget ?? null,
      spinDuration: options.spinDuration ?? 2,
      hoverDuration: Math.max(0.05, options.hoverDuration ?? 0.2),
      parallaxOn: options.parallaxOn ?? true,
      hideDefaultCursor: options.hideDefaultCursor ?? true,
      size: Math.max(4, options.size ?? 36),
      cornerSize: Math.max(2, options.cornerSize ?? 12),
      thickness: Math.max(0.5, options.thickness ?? 3),
      padding: options.padding ?? 6,
      matchRadius: options.matchRadius ?? true,
      dotSize: Math.max(0, options.dotSize ?? 4),
      blendMode: options.blendMode ?? 'difference',
      showLabel: options.showLabel ?? true,
      clickEffect: options.clickEffect ?? true
    };

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const styleEl = document.createElement('style');
    document.head.appendChild(styleEl);

    const root = document.createElement('div');
    root.className = 'target-cursor';
    root.style.mixBlendMode = s.blendMode;
    root.style.opacity = '0';
    root.setAttribute('aria-hidden', 'true');

    const cornerEls = CORNER_ANGLES.map(() => {
      const span = document.createElement('span');
      span.className = 'target-cursor__corner';
      root.appendChild(span);
      return span;
    });

    const dotEl = document.createElement('span');
    dotEl.className = 'target-cursor__dot';
    root.appendChild(dotEl);

    const labelEl = document.createElement('span');
    labelEl.className = 'target-cursor__label';
    root.appendChild(labelEl);

    document.body.appendChild(root);

    const spring = (state, goal, stiffness, damping, dt) => {
      const steps = 2;
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        state.v += (stiffness * (goal - state.x) - damping * state.v) * h;
        state.x += state.v * h;
      }
    };

    const pointer = { x: 0, y: 0, inside: false, seen: false, pressed: false };
    const centerX = { x: 0, v: 0 };
    const centerY = { x: 0, v: 0 };
    const halfW = { x: 0, v: 0 };
    const halfH = { x: 0, v: 0 };
    const radius = { x: 0, v: 0 };
    const turn = { x: 0, v: 0 };
    const lock = { x: 0, v: 0 };
    const press = { x: 0, v: 0 };
    const presence = { x: 0, v: 0 };
    let target = null;
    let targetRadius = 0;
    let quarter = 0;
    let spinSpeed = 0;
    let raf = 0;
    let last = 0;
    let lastLabel = '';
    let lastColor = '';

    const hideCursor = () => {
      const rule = s.hideDefaultCursor && pointer.inside ? 'html, html * { cursor: none !important; }' : '';
      if (styleEl.textContent !== rule) styleEl.textContent = rule;
    };

    const findTarget = (x, y, element) => {
      const node = element && element.closest ? element : document.elementFromPoint(x, y);
      return node?.closest?.(s.targetSelector) || null;
    };

    const lockOn = next => {
      if (next === target) return;
      target = next;
      if (target) {
        quarter = Math.round(turn.x / QUARTER);
        targetRadius = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 0;
        spinSpeed = 0;
      }
    };

    const frame = now => {
      raf = 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;

      if (target && !target.isConnected) lockOn(null);
      const rect = target ? target.getBoundingClientRect() : null;
      const locked = !!rect && pointer.inside;
      const snapW = 4.6 / s.hoverDuration;
      const snapK = snapW * snapW;
      const snapC = 2 * 0.62 * snapW;

      spring(presence, pointer.inside ? 1 : 0, 260, 32, dt);
      spring(lock, locked ? 1 : 0, snapK, 2 * snapW, dt);
      spring(press, pointer.pressed && s.clickEffect ? 1 : 0, 900, 40, dt);

      let goalX = pointer.x;
      let goalY = pointer.y;
      let goalW = s.size / 2;
      let goalH = s.size / 2;
      let goalR = Math.min(2, s.cornerSize / 4);
      if (locked) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const lean = s.parallaxOn ? 0.08 : 0;
        goalX = cx + (pointer.x - cx) * lean;
        goalY = cy + (pointer.y - cy) * lean;
        const odd = Math.abs(quarter) % 2 === 1;
        const w = rect.width / 2 + s.padding;
        const h = rect.height / 2 + s.padding;
        goalW = odd ? h : w;
        goalH = odd ? w : h;
        goalR = s.matchRadius ? Math.min(targetRadius + Math.max(0, s.padding), s.cornerSize) : 0;
      }

      if (!pointer.inside && presence.x < 0.01) pointer.seen = false;
      if (!pointer.seen) {
        centerX.x = goalX;
        centerY.x = goalY;
        halfW.x = goalW;
        halfH.x = goalH;
        pointer.seen = pointer.inside;
      }

      const follow = locked ? snapK : 2200;
      const followC = locked ? snapC : 2 * Math.sqrt(2200);
      spring(centerX, goalX, follow, followC, dt);
      spring(centerY, goalY, follow, followC, dt);
      spring(halfW, goalW, snapK, snapC, dt);
      spring(halfH, goalH, snapK, snapC, dt);
      spring(radius, goalR, snapK, 2 * snapW, dt);

      if (locked) {
        spring(turn, quarter * QUARTER, snapK, snapC, dt);
      } else {
        const speed = s.spinDuration > 0 && !reduce ? (Math.PI * 2) / s.spinDuration : 0;
        spinSpeed += (speed - spinSpeed) * (1 - Math.exp(-dt * 3));
        turn.v = spinSpeed;
        turn.x += spinSpeed * dt;
      }

      const squeeze = 1 - press.x * 0.14;
      const cos = Math.cos(turn.x);
      const sin = Math.sin(turn.x);
      const w = Math.max(0, halfW.x) * squeeze;
      const h = Math.max(0, halfH.x) * squeeze;
      const local = [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h]
      ];
      const r = Math.max(0, Math.min(radius.x, s.cornerSize));
      const degrees = (turn.x * 180) / Math.PI;
      let left = Infinity;
      let top = Infinity;

      cornerEls.forEach((corner, i) => {
        const [lx, ly] = local[i];
        const x = centerX.x + lx * cos - ly * sin;
        const y = centerY.x + lx * sin + ly * cos;
        left = Math.min(left, x);
        top = Math.min(top, y);
        corner.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${(CORNER_ANGLES[i] + degrees).toFixed(2)}deg)`;
        corner.style.width = `${s.cornerSize}px`;
        corner.style.height = `${s.cornerSize}px`;
        corner.style.borderWidth = `${s.thickness}px 0 0 ${s.thickness}px`;
        corner.style.borderTopLeftRadius = `${r.toFixed(2)}px`;
      });

      const dotScale = 1 - press.x * 0.35;
      dotEl.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) translate(-50%, -50%) scale(${dotScale.toFixed(3)})`;
      dotEl.style.width = `${s.dotSize}px`;
      dotEl.style.height = `${s.dotSize}px`;

      const text = s.showLabel && target ? target.getAttribute('data-cursor-label') || '' : '';
      if (text && text !== lastLabel) labelEl.textContent = text;
      if (text) lastLabel = text;
      const shown = text ? Math.max(0, Math.min(1, lock.x)) : 0;
      labelEl.style.transform = `translate3d(${left.toFixed(2)}px, ${(top - 8).toFixed(2)}px, 0) translateY(-100%) translateY(${((1 - shown) * 4).toFixed(2)}px)`;
      labelEl.style.opacity = shown.toFixed(3);

      const mix = s.cursorColorOnTarget ? Math.round(Math.max(0, Math.min(1, lock.x)) * 100) : 0;
      const color = mix ? `color-mix(in oklab, ${s.cursorColorOnTarget} ${mix}%, ${s.cursorColor})` : s.cursorColor;
      if (color !== lastColor) {
        root.style.setProperty('--target-cursor-color', color);
        lastColor = color;
      }
      root.style.opacity = Math.max(0, Math.min(1, presence.x)).toFixed(3);

      const resting =
        !pointer.inside &&
        presence.x < 0.002 &&
        Math.abs(presence.v) < 0.002 &&
        Math.abs(lock.x) < 0.002 &&
        Math.abs(press.x) < 0.002;
      const spinning = pointer.inside && !locked && spinSpeed > 0.0001;
      const moving =
        Math.abs(centerX.v) + Math.abs(centerY.v) + Math.abs(halfW.v) + Math.abs(halfH.v) + Math.abs(turn.v) > 0.01 ||
        Math.abs(goalX - centerX.x) + Math.abs(goalY - centerY.x) > 0.05 ||
        Math.abs(lock.v) + Math.abs(press.v) + Math.abs(presence.v) > 0.001;
      if (!resting && (spinning || moving || locked)) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onPointerMove = event => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!pointer.inside) {
        pointer.inside = true;
        hideCursor();
      }
      lockOn(findTarget(pointer.x, pointer.y, event.target));
      wake();
    };

    const onPointerDown = event => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      pointer.pressed = true;
      wake();
    };

    const onPointerUp = () => {
      pointer.pressed = false;
      wake();
    };

    const onLeave = () => {
      pointer.inside = false;
      pointer.pressed = false;
      lockOn(null);
      hideCursor();
      wake();
    };

    const onScroll = () => {
      if (!pointer.inside) return;
      lockOn(findTarget(pointer.x, pointer.y));
      wake();
    };

    const cleanup = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', onScroll, { capture: true });
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      styleEl.remove();
      root.remove();
      window.__targetCursorCleanup = null;
    };

    const onMediaChange = () => {
      if (!finePointer.matches) cleanup();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    finePointer.addEventListener('change', onMediaChange);

    window.__targetCursorCleanup = cleanup;
    return cleanup;
  };

  /* ========================================================================
     11. ACIDSQUARES (React Bits WebGL2 Perspective Relief Grid for #services)
     ======================================================================== */
  window.initAcidSquares = function initAcidSquares(container, options = {}) {
    if (!container) return null;
    const canvas = container.querySelector('.acid-squares-canvas');
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      depth: true,
      stencil: false
    });
    if (!canvas || !gl) return null;

    const MAX_RIPPLES = 8;
    const MESH = { low: 150, medium: 210, high: 280 };
    const AREA = [-42, -76, 84, 94];
    const MAX_RENDER_DIM = 2400;
    const INTRO_SECONDS = 3;
    const REVEAL_SECONDS = 2.6;
    const REVEAL_REACH = 19;
    const ORIGIN = [0, -3];
    const HOVER_EFFECTS = { press: 1, lift: -1, none: 0 };
    const LIGHTING = {
      split: [
        [7, 4.2, -4, 4, 4],
        [-8, 3.6, 3, 4, 4]
      ],
      backlit: [
        [6, 1.6, -15, 5, 3],
        [-7, 1.4, -13, 5, 3]
      ],
      overhead: [
        [3, 7.5, -4, 3, 3],
        [-3, 7, -1, 3, 3]
      ]
    };
    const DEG = Math.PI / 180;

    const FIELD = `
uniform vec4 uRipples[${MAX_RIPPLES}];
uniform vec4 uWave;
uniform float uSquare;
uniform float uClock;
uniform vec4 uSwell;
uniform vec4 uHover;
uniform vec4 uIntro;

float reachOf(vec2 delta, out vec2 grad) {
  vec2 a = abs(delta);
  vec2 dir = vec2(delta.x < 0.0 ? -1.0 : 1.0, delta.y < 0.0 ? -1.0 : 1.0);
  float round_ = length(delta);
  vec2 roundGrad = delta / max(round_, 1e-4);
  float m = max(max(a.x, a.y), 1e-4);
  vec2 k = a / m;
  vec2 k3 = k * k * k;
  float sum = dot(k3, k);
  float root = sqrt(sqrt(sum));
  float square = m * root;
  vec2 squareGrad = dir * k3 / (root * root * root);
  float d = mix(round_, square, uSquare);
  vec2 g = mix(roundGrad, squareGrad, uSquare);
  float soft = sqrt(d * d + 0.36);
  grad = g * d / soft;
  return soft - 0.6;
}

vec3 field(vec2 p) {
  float t = uSwell.w;
  float f = uSwell.y;
  vec2 k1 = vec2(0.19, 0.11) * f;
  vec2 k2 = vec2(-0.09, 0.23) * f;
  vec2 k3 = vec2(0.29, -0.17) * f;
  float a1 = dot(p, k1) + t * 0.55;
  float a2 = dot(p, k2) - t * 0.42 + 1.3;
  float a3 = dot(p, k3) + t * 0.74 + 2.1;
  float h = 0.55 * sin(a1) + 0.4 * sin(a2) + 0.22 * sin(a3);
  vec2 g = 0.55 * cos(a1) * k1 + 0.4 * cos(a2) * k2 + 0.22 * cos(a3) * k3;
  h *= uSwell.x;
  g *= uSwell.x;
  vec2 dg;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipples[i];
    if (r.w <= 0.0) continue;
    float age = uClock - r.z;
    if (age <= 0.0) continue;
    float d = reachOf(p - r.xy, dg);
    float radius = age * uWave.y;
    float x = (d - radius) / uWave.z;
    float life = clamp(1.0 - radius / uWave.w, 0.0, 1.0);
    float strength = r.w * uWave.x * life * life * smoothstep(0.0, 1.5, radius);
    float bump = exp(-x * x);
    h += bump * strength;
    g += -2.0 * x * bump * strength / uWave.z * dg;
  }
  if (uIntro.w > 0.0) {
    float d = reachOf(p - uIntro.xy, dg);
    float x = (d - uIntro.z) / 2.2;
    float bump = exp(-x * x) * uIntro.w;
    h += bump;
    g += -2.0 * x * bump / 2.2 * dg;
  }
  vec2 hd = p - uHover.xy;
  float hr = max(uHover.z, 1e-3);
  float hover = exp(-dot(hd, hd) / (hr * hr)) * uHover.w;
  h -= hover;
  g += 2.0 * hd / (hr * hr) * hover;
  return vec3(h, g);
}
`;

    const VERTEX = `#version 300 es
precision highp float;
${FIELD}
layout(location = 0) in vec2 aGrid;
uniform mat4 uViewProj;
uniform vec4 uArea;
out vec2 vGround;
out vec3 vWorld;
void main() {
  vec2 ground = uArea.xy + aGrid * uArea.zw;
  vec3 f = field(ground);
  vWorld = vec3(ground.x, f.x, ground.y);
  vGround = ground;
  gl_Position = uViewProj * vec4(vWorld, 1.0);
}`;

    const FRAGMENT = `#version 300 es
precision highp float;
${FIELD}
uniform vec3 uEye;
uniform vec3 uColor;
uniform vec3 uAccent;
uniform vec3 uSecond;
uniform vec3 uLightA;
uniform vec3 uLightB;
uniform float uTile;
uniform float uAngle;
uniform float uGap;
uniform float uRound;
uniform float uSoftness;
uniform float uBulge;
uniform float uGloss;
uniform vec2 uRange;
uniform float uBrightness;
uniform float uGrain;
uniform float uGrainScale;
uniform float uLightMode;
uniform float uOpacity;
uniform vec4 uReveal;
uniform vec2 uView;
uniform float uFade;
uniform float uFrame;
in vec2 vGround;
in vec3 vWorld;
out vec4 outColor;

float smoother(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 f = field(vGround);
  vec3 n0 = normalize(vec3(-f.y, 1.0, -f.z));
  vec3 tx = normalize(vec3(1.0, f.y, 0.0));
  vec3 tz = normalize(cross(tx, n0));
  tx = normalize(cross(n0, tz));

  float c = cos(uAngle);
  float s = sin(uAngle);
  mat2 toTile = mat2(c, -s, s, c);
  vec2 q = toTile * vGround / uTile;
  vec2 cell = floor(q);
  vec2 local = q - cell - 0.5;
  float footprint = max(length(fwidth(q)), 1e-5);

  float on = 1.0;
  if (uReveal.w < 1.0) {
    vec2 centre = transpose(toTile) * (cell + 0.5) * uTile;
    vec2 dg;
    float d = reachOf(centre - uReveal.xy, dg);
    float delay = hash(vec3(cell, 7.0)) * 1.1;
    on = max(smoother((uReveal.z - d - delay) / 1.6), uReveal.w);
  }

  float half_ = (0.5 - uGap * 0.5) * mix(0.62, 1.0, on);
  float radius = min(uRound * half_, half_);
  vec2 dd = abs(local) - (half_ - radius);
  float d = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - radius;
  vec2 outward = dd.x > 0.0 || dd.y > 0.0 ? normalize(max(dd, 0.0) * sign(local)) : (dd.x > dd.y ? vec2(sign(local.x), 0.0) : vec2(0.0, sign(local.y)));

  float bevelWidth = max(mix(0.04, 0.42, uSoftness) * half_, footprint * 1.5);
  float edge = clamp((d + bevelWidth) / bevelWidth, 0.0, 1.0);
  float dome = uBulge * 0.5 * length(local) / max(half_, 1e-3);
  float theta = edge * edge * mix(0.7, 1.35, uSoftness) + dome;
  vec2 outwardGround = transpose(toTile) * outward;
  vec2 domeGround = transpose(toTile) * (local / max(length(local), 1e-4));
  vec3 bend = normalize(tx * mix(domeGround.x, outwardGround.x, edge) + tz * mix(domeGround.y, outwardGround.y, edge));
  float crowd = smoothstep(0.08, 0.3, footprint);
  theta *= 1.0 - crowd;
  vec3 n = normalize(n0 * cos(theta) + bend * sin(theta));

  float inside = 1.0 - smoothstep(-footprint * 0.75, footprint * 0.75, d);
  float area = (2.0 * half_) * (2.0 * half_) - (4.0 - 3.14159) * radius * radius;
  inside = mix(inside, area, crowd) * on;

  vec3 toEye = uEye - vWorld;
  float dist = length(toEye);
  vec3 v = toEye / dist;
  vec3 la = uLightA - vWorld;
  vec3 lb = uLightB - vWorld;
  float da = length(la);
  float db = length(lb);
  la /= da;
  lb /= db;
  float fa = 1.0 / (1.0 + da * da * 0.02);
  float fb = 1.0 / (1.0 + db * db * 0.02);

  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 ha = normalize(la + v);
  vec3 hb = normalize(lb + v);
  float shine = mix(10.0, 90.0, uGloss);
  float norm = (shine + 8.0) / 60.0;
  float specA = pow(max(dot(n, ha), 0.0), shine) * norm;
  float specB = pow(max(dot(n, hb), 0.0), shine) * norm;
  float sheenA = pow(max(dot(n, ha), 0.0), 8.0);
  float sheenB = pow(max(dot(n, hb), 0.0), 8.0);
  float diffA = max(dot(n, la), 0.0);
  float diffB = max(dot(n, lb), 0.0);
  vec3 r = reflect(-v, n);
  float rim = exp((dot(r, normalize(vec3(0.15, 0.55, -1.0))) - 1.0) * 6.0);
  float occlusion = mix(1.0, 0.35, edge * edge);
  float edgeLight = edge * edge;

  vec3 color;
  float alpha;
  if (uLightMode > 0.5) {
    float luma = dot(uColor, vec3(0.299, 0.587, 0.114));
    vec3 body = mix(vec3(luma), uColor, 0.5) * 0.96;
    vec3 keyDir = normalize(vec3(-0.35, 0.85, 0.45));
    float shade = clamp(dot(n, keyDir) * 0.6 + 0.5, 0.0, 1.0);
    float wa = clamp(diffA * fa * 9.0, 0.0, 1.0);
    float wb = clamp(diffB * fb * 9.0, 0.0, 1.0);
    vec3 hue = (uAccent * wa + uSecond * wb) / max(wa + wb, 1e-3);
    vec3 lit = body * mix(vec3(1.0), hue, clamp(wa + wb, 0.0, 1.0) * 0.42) * mix(0.7, 1.05, shade);
    lit += vec3(1.0) * (specA * fa + specB * fb) * 2.4 * uGloss;
    lit *= mix(1.0, 0.8, edgeLight * (1.0 - crowd));
    color = lit;
    alpha = inside;
  } else {
    float luma = dot(uColor, vec3(0.299, 0.587, 0.114));
    vec3 body = mix(vec3(luma), uColor, 0.35) + vec3(0.02);
    vec3 lit = body * 0.25;
    lit += body * (uAccent * diffA * fa + uSecond * diffB * fb) * 14.0;
    lit += uAccent * (specA * (0.55 + 1.6 * edgeLight) + sheenA * 0.3) * fa * 9.0 * uGloss;
    lit += uSecond * (specB * (0.55 + 1.6 * edgeLight) + sheenB * 0.3) * fb * 9.0 * uGloss;
    lit += mix(uSecond, vec3(1.0), 0.4) * rim * fresnel * 0.35 * uGloss;
    lit *= occlusion;
    color = lit * inside;
    alpha = inside;
  }

  float fade = 1.0 - smoother((dist - uRange.x) / max(uRange.y - uRange.x, 1e-3));
  alpha *= fade * uOpacity;
  color *= uBrightness;
  if (uLightMode < 0.5) color = 1.0 - exp(-color * 1.1);

  vec2 grainCell = floor(gl_FragCoord.xy / uGrainScale);
  float grain = hash(vec3(grainCell, uFrame)) + hash(vec3(grainCell + 17.0, uFrame + 3.0)) - 1.0;
  float lum = dot(color, vec3(0.299, 0.587, 0.114));
  color += grain * uGrain * (uLightMode > 0.5 ? 0.6 : 0.25 + 0.75 * sqrt(clamp(lum, 0.0, 1.0)));
  color = clamp(color, 0.0, 1.0);

  vec2 uv = gl_FragCoord.xy / uView;
  float edgeFade = max(uFade * 0.5, 1e-4);
  float mask = uFade > 0.0 ? smoother(uv.x / edgeFade) * smoother((1.0 - uv.x) / edgeFade) * smoother(uv.y / edgeFade) * smoother((1.0 - uv.y) / edgeFade) : 1.0;
  alpha *= mask;
  outColor = vec4(color * alpha, alpha);
}`;

    const UNIFORMS = [
      'uRipples', 'uWave', 'uSquare', 'uClock', 'uSwell', 'uHover', 'uIntro',
      'uViewProj', 'uArea', 'uEye', 'uColor', 'uAccent', 'uSecond',
      'uLightA', 'uLightB', 'uTile', 'uAngle', 'uGap', 'uRound', 'uSoftness',
      'uBulge', 'uGloss', 'uRange', 'uBrightness', 'uGrain', 'uGrainScale',
      'uLightMode', 'uOpacity', 'uReveal', 'uView', 'uFade', 'uFrame'
    ];

    const clampVal = (value, min, max) => Math.min(max, Math.max(min, value));
    const easeVal = x => { const t = clampVal(x, 0, 1); return 1 - (1 - t) * (1 - t) * (1 - t); };
    const glideVal = x => { const t = clampVal(x, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
    const smoothstepVal = (a, b, x) => { const t = clampVal((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };

    const link = () => {
      const vertex = compile(gl.VERTEX_SHADER, VERTEX);
      const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
      const program = gl.createProgram();
      if (!vertex || !fragment || !program) return null;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
      }
      const uniforms = {};
      for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name);
      return { program, uniforms };
    };

    const perspective = (fov, aspect, near, far) => {
      const f = 1 / Math.tan(fov / 2);
      const nf = 1 / (near - far);
      return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
    };

    const lookAt = (eye, target) => {
      let zx = eye[0] - target[0];
      let zy = eye[1] - target[1];
      let zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len;
      zy /= len;
      zz /= len;
      let xx = zz;
      let xz = -zx;
      len = Math.hypot(xx, xz) || 1;
      xx /= len;
      xz /= len;
      const yx = zy * xz;
      const yy = zz * xx - zx * xz;
      const yz = -zy * xx;
      return [
        xx, yx, zx, 0,
        0, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx * eye[0] + xz * eye[2]),
        -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
        -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
        1
      ];
    };

    const multiply = (a, b) => {
      const out = new Array(16);
      for (let col = 0; col < 4; col += 1) {
        for (let row = 0; row < 4; row += 1) {
          out[col * 4 + row] =
            a[row] * b[col * 4] + a[4 + row] * b[col * 4 + 1] + a[8 + row] * b[col * 4 + 2] + a[12 + row] * b[col * 4 + 3];
        }
      }
      return out;
    };

    const invert = a => {
      const b00 = a[0] * a[5] - a[1] * a[4];
      const b01 = a[0] * a[6] - a[2] * a[4];
      const b02 = a[0] * a[7] - a[3] * a[4];
      const b03 = a[1] * a[6] - a[2] * a[5];
      const b04 = a[1] * a[7] - a[3] * a[5];
      const b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12];
      const b07 = a[8] * a[14] - a[10] * a[12];
      const b08 = a[8] * a[15] - a[11] * a[12];
      const b09 = a[9] * a[14] - a[10] * a[13];
      const b10 = a[9] * a[15] - a[11] * a[13];
      const b11 = a[10] * a[15] - a[11] * a[14];
      const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      const k = det ? 1 / det : 0;
      return [
        (a[5] * b11 - a[6] * b10 + a[7] * b09) * k,
        (a[2] * b10 - a[1] * b11 - a[3] * b09) * k,
        (a[13] * b05 - a[14] * b04 + a[15] * b03) * k,
        (a[10] * b04 - a[9] * b05 - a[11] * b03) * k,
        (a[6] * b08 - a[4] * b11 - a[7] * b07) * k,
        (a[0] * b11 - a[2] * b08 + a[3] * b07) * k,
        (a[14] * b02 - a[12] * b05 - a[15] * b01) * k,
        (a[8] * b05 - a[10] * b02 + a[11] * b01) * k,
        (a[4] * b10 - a[5] * b08 + a[7] * b06) * k,
        (a[1] * b08 - a[0] * b10 - a[3] * b06) * k,
        (a[12] * b04 - a[13] * b02 + a[15] * b00) * k,
        (a[9] * b02 - a[8] * b04 - a[11] * b00) * k,
        (a[5] * b07 - a[4] * b09 - a[6] * b06) * k,
        (a[0] * b09 - a[1] * b07 + a[2] * b06) * k,
        (a[13] * b01 - a[12] * b03 - a[14] * b00) * k,
        (a[8] * b03 - a[9] * b01 + a[10] * b00) * k
      ];
    };

    const s = {
      color: String(options.color ?? '#120f17'),
      accentColor: String(options.accentColor ?? '#ff4fb8'),
      secondaryColor: String(options.secondaryColor ?? '#3b6bff'),
      tileSize: clampVal(options.tileSize ?? 1, 0.2, 5),
      gap: clampVal(options.gap ?? 0.12, 0, 0.6),
      roundness: clampVal(options.roundness ?? 0.25, 0, 1),
      softness: clampVal(options.softness ?? 0.5, 0, 1),
      bulge: clampVal(options.bulge ?? 0.3, 0, 1.5),
      rotation: (options.rotation ?? 35) * DEG,
      gloss: clampVal(options.gloss ?? 0.6, 0, 1),
      waves: Math.max(0, options.waves ?? 1),
      waveScale: clampVal(options.waveScale ?? 1, 0.1, 5),
      speed: Math.max(0, options.speed ?? 0.6),
      square: options.shape === 'round' ? 0 : 1,
      pulse: Math.max(0, options.pulse ?? 1),
      pulseSpeed: Math.max(0, options.pulseSpeed ?? 0.45),
      pulseSpacing: clampVal(options.pulseSpacing ?? 1, 0.2, 6),
      pulseWidth: clampVal(options.pulseWidth ?? 1, 0.1, 5),
      randomOrigin: options.pulseOrigin === 'random',
      brightness: Math.max(0, options.brightness ?? 1),
      lights: LIGHTING[options.lighting ?? 'split'] || LIGHTING.split,
      tilt: clampVal(options.tilt ?? 0.7, 0, 1),
      zoom: clampVal(options.zoom ?? 1, 0.3, 4),
      depth: clampVal(options.depth ?? 10, 2, 40),
      grain: Math.max(0, options.grain ?? 0.12),
      fade: clampVal(options.fade ?? 0, 0, 1),
      opacity: clampVal(options.opacity ?? 1, 0, 1),
      intro: options.intro ?? true,
      mouseInteraction: options.mouseInteraction ?? true,
      hover: HOVER_EFFECTS[options.hoverEffect ?? 'press'] ?? 1,
      mouseStrength: Math.max(0, options.mouseStrength ?? 1),
      mouseRadius: clampVal(options.mouseRadius ?? 0.35, 0.02, 2),
      pulseOnClick: options.pulseOnClick ?? true,
      mesh: MESH[options.detail ?? 'medium'] || MESH.medium,
      lightMode: options.lightMode ?? false,
      paused: options.paused ?? false,
      dpr: options.dpr
    };

    const surface = link();
    if (!surface) return null;

    const vao = gl.createVertexArray();
    const gridBuffer = gl.createBuffer();
    const indexBuffer = gl.createBuffer();
    let meshSize = 0;
    let indexCount = 0;

    const buildMesh = size => {
      if (size === meshSize) return;
      meshSize = size;
      const points = new Float32Array((size + 1) * (size + 1) * 2);
      let o = 0;
      for (let j = 0; j <= size; j += 1) {
        for (let i = 0; i <= size; i += 1) {
          points[o] = i / size;
          points[o + 1] = j / size;
          o += 2;
        }
      }
      const indices = new Uint32Array(size * size * 6);
      o = 0;
      for (let j = 0; j < size; j += 1) {
        for (let i = 0; i < size; i += 1) {
          const a = j * (size + 1) + i;
          const b = a + 1;
          const c = a + size + 1;
          const d = c + 1;
          indices[o] = a;
          indices[o + 1] = c;
          indices[o + 2] = b;
          indices[o + 3] = b;
          indices[o + 4] = c;
          indices[o + 5] = d;
          o += 6;
        }
      }
      indexCount = indices.length;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    };

    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const probeContext = probe.getContext('2d', { willReadFrequently: true });
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const state = {
      clock: 0,
      swell: 0,
      lights: 0,
      frame: 0,
      nextRipple: 1.2,
      ripples: [],
      intro: s.intro && !reduce ? 0 : INTRO_SECONDS,
      width: 1,
      height: 1,
      colorKey: '',
      color: [0.07, 0.06, 0.09],
      accent: [1, 0.31, 0.72],
      second: [0.23, 0.42, 1],
      pointer: { x: 0, y: 0, inside: false },
      hover: { x: 0, z: 0, vx: 0, vz: 0, presence: 0, placed: false },
      look: { x: 0, y: 0, vx: 0, vy: 0 },
      seed: 1,
      camera: null
    };
    let raf = 0;
    let last = 0;
    let visible = false;

    const toRgb = (value, fallback) => {
      if (!probeContext || !value) return fallback;
      const css = /^[0-9a-f]{3,8}$/i.test(value) ? `#${value}` : value;
      probeContext.clearRect(0, 0, 1, 1);
      probeContext.fillStyle = '#000000';
      probeContext.fillStyle = css;
      probeContext.fillRect(0, 0, 1, 1);
      const [r, g, b] = probeContext.getImageData(0, 0, 1, 1).data;
      return [r / 255, g / 255, b / 255];
    };

    const resolveColors = () => {
      const key = `${s.color}|${s.accentColor}|${s.secondaryColor}`;
      if (key === state.colorKey) return;
      state.colorKey = key;
      state.color = toRgb(s.color, [0.07, 0.06, 0.09]);
      state.accent = toRgb(s.accentColor, [1, 0.31, 0.72]);
      state.second = toRgb(s.secondaryColor, [0.23, 0.42, 1]);
    };

    const random = () => {
      state.seed = (state.seed * 16807) % 2147483647;
      return (state.seed - 1) / 2147483646;
    };

    const cameraFor = () => {
      const aspect = state.width / Math.max(state.height, 1);
      const distance = 8 / s.zoom;
      const yaw = state.look.x * 0.16;
      const pitch = 1.5 - s.tilt * 1.26 + state.look.y * 0.05;
      const target = [ORIGIN[0], 0, ORIGIN[1]];
      const eye = [
        target[0] + Math.sin(yaw) * Math.cos(pitch) * distance,
        target[1] + Math.sin(pitch) * distance,
        target[2] + Math.cos(yaw) * Math.cos(pitch) * distance
      ];
      const projection = perspective(0.8, aspect, 0.1, 400);
      const view = lookAt(eye, target);
      const viewProj = multiply(projection, view);
      return { eye, target, viewProj, inverse: invert(viewProj), distance };
    };

    const rippleData = new Float32Array(MAX_RIPPLES * 4);

    const render = () => {
      buildMesh(s.mesh);
      resolveColors();
      const camera = cameraFor();
      state.camera = camera;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(surface.program);
      const u = surface.uniforms;
      rippleData.fill(0);
      state.ripples.forEach((ripple, index) => {
        rippleData[index * 4] = ripple.x;
        rippleData[index * 4 + 1] = ripple.z;
        rippleData[index * 4 + 2] = ripple.start;
        rippleData[index * 4 + 3] = ripple.strength;
      });
      const introAge = state.intro;
      const revealing = introAge < INTRO_SECONDS;
      const revealRadius = glideVal(introAge / REVEAL_SECONDS) * REVEAL_REACH;
      const settle = easeVal(introAge / INTRO_SECONDS);
      gl.uniform4fv(u.uRipples, rippleData);
      gl.uniform4f(u.uWave, 0.55 * s.pulse, 3 * Math.max(s.pulseSpeed, 0.05) + 1.2, 1.6 * s.pulseWidth, 46);
      gl.uniform1f(u.uSquare, s.square);
      gl.uniform1f(u.uClock, state.clock);
      gl.uniform4f(u.uSwell, 1.3 * s.waves * (0.25 + 0.75 * settle), 1.9 / s.waveScale, 0, state.swell);
      gl.uniform4f(
        u.uHover,
        state.hover.x,
        state.hover.z,
        (3 * s.mouseRadius) / 0.35,
        0.7 * state.hover.presence * s.mouseStrength * s.hover
      );
      gl.uniform4f(
        u.uIntro,
        ORIGIN[0],
        ORIGIN[1],
        revealRadius,
        revealing ? 0.9 * (1 - smoothstepVal(0.55, 1, introAge / INTRO_SECONDS)) : 0
      );
      gl.uniformMatrix4fv(u.uViewProj, false, camera.viewProj);
      gl.uniform4f(u.uArea, AREA[0] + ORIGIN[0], AREA[1] + ORIGIN[1], AREA[2], AREA[3]);
      gl.uniform3f(u.uEye, camera.eye[0], camera.eye[1], camera.eye[2]);
      gl.uniform3f(u.uColor, state.color[0], state.color[1], state.color[2]);
      gl.uniform3f(u.uAccent, state.accent[0], state.accent[1], state.accent[2]);
      gl.uniform3f(u.uSecond, state.second[0], state.second[1], state.second[2]);
      const orbit = state.lights;
      const reach = camera.distance / 8;
      const lightLevel = 0.35 + 0.65 * settle;
      const [first, second] = s.lights;
      gl.uniform3f(
        u.uLightA,
        camera.target[0] + (first[0] + Math.sin(orbit * 0.7) * first[3]) * reach,
        first[1] * reach * lightLevel + 0.6,
        camera.target[2] + (first[2] + Math.cos(orbit * 0.5) * first[4]) * reach
      );
      gl.uniform3f(
        u.uLightB,
        camera.target[0] + (second[0] + Math.cos(orbit * 0.6) * second[3]) * reach,
        second[1] * reach * lightLevel + 0.6,
        camera.target[2] + (second[2] + Math.sin(orbit * 0.45) * second[4]) * reach
      );
      gl.uniform1f(u.uTile, 1.2 * s.tileSize);
      gl.uniform1f(u.uAngle, s.rotation);
      gl.uniform1f(u.uGap, s.gap);
      gl.uniform1f(u.uRound, s.roundness);
      gl.uniform1f(u.uSoftness, s.softness);
      gl.uniform1f(u.uBulge, s.bulge);
      gl.uniform1f(u.uGloss, s.gloss);
      const far = Math.min(s.depth * 3.2 * reach, AREA[3] * 0.62);
      gl.uniform2f(u.uRange, far * 0.5, far);
      gl.uniform1f(u.uBrightness, s.brightness);
      const pixelRatio = canvas.height / Math.max(state.height, 1);
      gl.uniform1f(u.uGrain, s.grain);
      gl.uniform1f(u.uGrainScale, Math.max(1, pixelRatio));
      gl.uniform1f(u.uLightMode, s.lightMode ? 1 : 0);
      gl.uniform1f(u.uOpacity, s.opacity);
      gl.uniform4f(u.uReveal, ORIGIN[0], ORIGIN[1], revealRadius, revealing ? 0 : 1);
      gl.uniform2f(u.uView, canvas.width, canvas.height);
      gl.uniform1f(u.uFade, s.fade);
      gl.uniform1f(u.uFrame, state.frame % 977);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
    };

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const baseDpr = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      const longest = Math.max(width, height) * baseDpr;
      const ratio = longest > MAX_RENDER_DIM ? (baseDpr * MAX_RENDER_DIM) / longest : baseDpr;
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      state.width = width;
      state.height = height;
      render();
    };

    const groundPoint = (px, py) => {
      const camera = state.camera;
      if (!camera) return null;
      const nx = (px / state.width) * 2 - 1;
      const ny = 1 - (py / state.height) * 2;
      const m = camera.inverse;
      const fx = m[0] * nx + m[4] * ny + m[8] + m[12];
      const fy = m[1] * nx + m[5] * ny + m[9] + m[13];
      const fz = m[2] * nx + m[6] * ny + m[10] + m[14];
      const fw = m[3] * nx + m[7] * ny + m[11] + m[15];
      const dx = fx / fw - camera.eye[0];
      const dy = fy / fw - camera.eye[1];
      const dz = fz / fw - camera.eye[2];
      if (dy >= -1e-4) return null;
      const t = -camera.eye[1] / dy;
      return { x: camera.eye[0] + dx * t, z: camera.eye[2] + dz * t };
    };

    const spawn = (x, z, strength) => {
      state.ripples.push({ x, z, start: state.clock, strength });
      while (state.ripples.length > MAX_RIPPLES) state.ripples.shift();
    };

    const frame = now => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const moving = !s.paused && !reduce;
      if (moving) {
        state.frame += 1;
        state.clock += dt;
        state.intro += dt;
        state.swell += dt * s.speed;
        state.lights += dt * s.speed * 0.6;
        const travel = 3 * Math.max(s.pulseSpeed, 0.05) + 1.2;
        const interval = (10 * s.pulseSpacing) / travel;
        if (s.pulse > 0 && state.clock >= state.nextRipple) {
          if (s.randomOrigin) {
            const spot = groundPoint((0.15 + random() * 0.7) * state.width, (0.25 + random() * 0.6) * state.height);
            if (spot) spawn(spot.x, spot.z, 1);
          } else {
            spawn(ORIGIN[0], ORIGIN[1], 1);
          }
          state.nextRipple = state.clock + interval * (s.randomOrigin ? 0.6 : 1);
        }
        const lifetime = 46 / travel + 1;
        state.ripples = state.ripples.filter(ripple => state.clock - ripple.start < lifetime);
      } else if (state.intro < INTRO_SECONDS) {
        state.intro = INTRO_SECONDS;
      }

      const { pointer, hover, look } = state;
      const active = s.mouseInteraction && pointer.inside && !reduce;
      const spot = active && s.hover !== 0 ? groundPoint(pointer.x, pointer.y) : null;
      if (spot) {
        if (!hover.placed) {
          hover.x = spot.x;
          hover.z = spot.z;
          hover.vx = 0;
          hover.vz = 0;
          hover.placed = true;
        }
        hover.vx += (90 * (spot.x - hover.x) - 19 * hover.vx) * dt;
        hover.vz += (90 * (spot.z - hover.z) - 19 * hover.vz) * dt;
        hover.x += hover.vx * dt;
        hover.z += hover.vz * dt;
      }
      const goal = spot ? 1 : 0;
      hover.presence += (goal - hover.presence) * (1 - Math.exp(-dt / (goal > hover.presence ? 0.35 : 0.6)));
      if (!spot && hover.presence < 0.001) hover.placed = false;
      const lookX = active ? (pointer.x / state.width - 0.5) * 0.5 : 0;
      const lookY = active ? (0.5 - pointer.y / state.height) * 0.5 : 0;
      look.vx += (30 * (lookX - look.x) - 11 * look.vx) * dt;
      look.vy += (30 * (lookY - look.y) - 11 * look.vy) * dt;
      look.x += look.vx * dt;
      look.y += look.vy * dt;

      render();
      const settling =
        Math.abs(goal - hover.presence) > 0.002 ||
        Math.hypot(hover.vx, hover.vz) > 0.01 ||
        Math.abs(lookX - look.x) > 0.0002 ||
        Math.abs(lookY - look.y) > 0.0002;
      if (moving || settling) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const onPointerMove = event => {
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      state.pointer.x = x;
      state.pointer.y = y;
      state.pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      wake();
    };

    const onPointerDown = event => {
      if (!s.mouseInteraction || !s.pulseOnClick || event.button !== 0 || reduce) return;
      if (
        event.target instanceof Element &&
        event.target.closest('a, button, input, textarea, select, label, [role="button"]')
      ) {
        return;
      }
      const rect = container.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      const spot = groundPoint(x, y);
      if (spot) spawn(spot.x, spot.z, 1.15);
      wake();
    };

    const onPointerLeave = () => {
      state.pointer.inside = false;
      wake();
    };

    new ResizeObserver(resize).observe(container);
    new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        last = 0;
        wake();
      }
    }, { rootMargin: '220px 0px' }).observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', () => { last = 0; wake(); });
    resize();
    return { wake };
  };

  /* ========================================================================
     12. TILTED CARD (React Bits 3D Spring Tilt Cards for #why-aventro)
     ======================================================================== */
  window.initTiltedCards = function initTiltedCards(selectorOrElements, options = {}) {
    const elements =
      typeof selectorOrElements === 'string'
        ? Array.from(document.querySelectorAll(selectorOrElements))
        : Array.isArray(selectorOrElements)
          ? selectorOrElements
          : selectorOrElements instanceof Element
            ? [selectorOrElements]
            : Array.from(selectorOrElements || []);
    if (!elements.length) return [];

    const clampVal = (value, min, max) => Math.min(max, Math.max(min, value));
    const parseColor = value => {
      const text = String(value || '').trim();
      const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
      if (hex) {
        const full = hex[1].length === 3 ? hex[1].replace(/./g, d => d + d) : hex[1];
        return [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16));
      }
      const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text);
      if (rgb) return [rgb[1], rgb[2], rgb[3]].map(ch => clampVal(Math.round(parseFloat(ch)), 0, 255));
      return null;
    };
    const toLength = value => (typeof value === 'number' ? `${value}px` : String(value));
    const smoother = t => {
      const x = clampVal(t, 0, 1);
      return x * x * x * (x * (x * 6 - 15) + 10);
    };
    const step = (state, key, target, omega, zeta, dt) => {
      const velocity = `v${key}`;
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let index = 0; index < steps; index++) {
        state[velocity] += (omega * omega * (target - state[key]) - 2 * zeta * omega * state[velocity]) * h;
        state[key] += state[velocity] * h;
      }
      const settled = Math.abs(target - state[key]) < 0.001 && Math.abs(state[velocity]) < 0.01;
      if (settled) {
        state[key] = target;
        state[velocity] = 0;
      }
      return !settled;
    };

    const glareRgb = (parseColor(options.glareColor ?? '#3B82F6') || [59, 130, 246]).join(', ');
    const baseCfg = {
      amplitude: clampVal(options.rotateAmplitude ?? 12, 0, 60),
      scale: Math.max(0.5, options.scaleOnHover ?? 1.05),
      smoothness: clampVal(options.smoothness ?? 0.6, 0, 1),
      glare: clampVal(options.glare ?? 0.55, 0, 1),
      shadow: clampVal(options.shadow ?? 0.5, 0, 1),
      parallax: Math.max(0, options.parallax ?? 1),
      axis: options.axis ?? 'both',
      reverse: Boolean(options.reverse ?? false),
      floating: Boolean(options.floating ?? false),
      gyroscope: options.gyroscope ?? true,
      intro: options.intro ?? true,
      radius: toLength(options.radius ?? 16),
      perspective: toLength(options.perspective ?? 800),
      showTooltip: options.showTooltip ?? true
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const tiltEls = [];

    elements.forEach((oldCard, idx) => {
      if (!oldCard || oldCard.dataset.tiltedCardInit === '1') return;

      const iconEl = oldCard.querySelector('.why-icon');
      const titleEl = oldCard.querySelector('.why-title');
      const descEl = oldCard.querySelector('.why-desc');
      const captionText = titleEl?.textContent?.trim() || '';

      const figure = document.createElement('figure');
      figure.className = 'tilted-card why-tilt-card cursor-target';
      figure.dataset.tiltedCardInit = '1';
      if (baseCfg.showTooltip && captionText) figure.setAttribute('data-cursor-label', captionText);
      figure.style.perspective = baseCfg.perspective;
      figure.style.setProperty('--tc-shadow-color', 'rgba(10, 27, 61, 0.24)');

      const shadowEl = document.createElement('div');
      shadowEl.className = 'tilted-card__shadow';
      shadowEl.setAttribute('aria-hidden', 'true');
      shadowEl.style.borderRadius = baseCfg.radius;

      const bodyEl = document.createElement('div');
      bodyEl.className = 'tilted-card__body';
      bodyEl.style.setProperty('--tc-radius', baseCfg.radius);
      bodyEl.style.setProperty('--tc-glare-rgb', glareRgb);

      const frontEl = document.createElement('div');
      frontEl.className = 'tilted-card__face tilted-card__front';

      const wrapLayer = (el, depth) => {
        if (!el) return null;
        const layer = document.createElement('div');
        layer.className = 'tilted-card__layer tilted-card__layer--flow';
        layer.style.setProperty('--tc-depth', String(depth));
        layer.appendChild(el);
        return layer;
      };

      const lIcon = wrapLayer(iconEl, 16);
      const lTitle = wrapLayer(titleEl, 10);
      const lDesc = wrapLayer(descEl, 5);
      if (lIcon) frontEl.appendChild(lIcon);
      if (lTitle) frontEl.appendChild(lTitle);
      if (lDesc) frontEl.appendChild(lDesc);

      const glareEl = document.createElement('span');
      glareEl.className = 'tilted-card__glare';
      glareEl.setAttribute('aria-hidden', 'true');
      const rimEl = document.createElement('span');
      rimEl.className = 'tilted-card__rim';
      rimEl.setAttribute('aria-hidden', 'true');
      const edgeEl = document.createElement('span');
      edgeEl.className = 'tilted-card__edge';
      edgeEl.setAttribute('aria-hidden', 'true');

      frontEl.appendChild(glareEl);
      frontEl.appendChild(rimEl);
      frontEl.appendChild(edgeEl);
      bodyEl.appendChild(frontEl);

      figure.appendChild(shadowEl);
      figure.appendChild(bodyEl);

      let captionEl = null;
      if (baseCfg.showTooltip && captionText) {
        captionEl = document.createElement('figcaption');
        captionEl.className = 'tilted-card__caption';
        captionEl.textContent = captionText;
        figure.appendChild(captionEl);
      }

      oldCard.parentNode.replaceChild(figure, oldCard);
      tiltEls.push(figure);

      const state = {
        rx: 0, vrx: 0,
        ry: 0, vry: 0,
        lift: 0, vlift: 0,
        ty: 0, vty: 0,
        tip: 0, vtip: 0,
        shown: 0, vshown: 0,
        tx: 0, tyy: 0
      };
      const pointer = { nx: 0, ny: 0, x: 0, y: 0, inside: false, mouse: false, vx: 0, last: 0 };
      const press = { active: false };
      const tilt = { gamma: 0, beta: 0, baseGamma: 0, baseBeta: 0, calibrated: false, live: false, asked: false };
      let opacity = 1;
      let entered = true;
      let introAt = -1;
      let time = Math.random() * 10;
      let raf = 0;
      let last = 0;
      let visible = false;
      const introDelay = idx * 80;

      if (baseCfg.intro && !reduced) {
        entered = false;
        opacity = 0;
        state.rx = 14;
        state.ty = 20;
        bodyEl.style.opacity = '0';
      }

      const frame = now => {
        raf = 0;
        const dt = clampVal((now - last) / 1000 || 0, 0, 0.05);
        last = Math.max(last, now);
        time += dt;
        let busy = false;

        const amplitude = baseCfg.amplitude * (reduced ? 0.3 : 1);
        const hovering = pointer.inside && pointer.mouse;
        const touching = press.active && !pointer.mouse;
        const following = hovering || touching;
        let inputX = 0;
        let inputY = 0;
        if (following) {
          inputX = pointer.nx;
          inputY = pointer.ny;
        } else if (tilt.live && baseCfg.gyroscope) {
          inputX = clampVal((tilt.gamma - tilt.baseGamma) / 22, -1, 1);
          inputY = clampVal((tilt.beta - tilt.baseBeta) / 22, -1, 1);
          tilt.baseGamma += (tilt.gamma - tilt.baseGamma) * (1 - Math.exp(-dt / 4));
          tilt.baseBeta += (tilt.beta - tilt.baseBeta) * (1 - Math.exp(-dt / 4));
          busy = true;
        } else if (baseCfg.floating && !reduced && visible) {
          inputX = 0.32 * Math.sin(time * 0.62) + 0.12 * Math.sin(time * 1.31 + 0.7);
          inputY = 0.26 * Math.sin(time * 0.83 + 1.9) + 0.1 * Math.sin(time * 1.57);
          busy = true;
        }
        if (baseCfg.axis === 'horizontal') inputY = 0;
        if (baseCfg.axis === 'vertical') inputX = 0;
        const sign = baseCfg.reverse ? -1 : 1;

        const omega = 20 * Math.pow(0.2, baseCfg.smoothness);
        const zeta = 1 - 0.3 * baseCfg.smoothness;
        const lifted = hovering || touching ? 1 : 0;

        if (!entered && introAt >= 0 && now >= introAt) entered = true;
        const settle = entered || !baseCfg.intro || reduced;
        busy = step(state, 'rx', settle ? -inputY * amplitude * sign : state.rx, omega, zeta, dt) || busy;
        busy = step(state, 'ry', settle ? inputX * amplitude * sign : state.ry, omega, zeta, dt) || busy;
        busy = step(state, 'ty', settle ? 0 : state.ty, omega * 0.8, 0.9, dt) || busy;
        busy = step(state, 'lift', lifted, omega, Math.max(zeta, 0.85), dt) || busy;
        if (settle && opacity < 1) {
          opacity = Math.min(1, opacity + dt / 0.45);
          busy = true;
        }

        const active = lifted > 0 || state.lift > 0.01;
        if (active !== figure.hasAttribute('data-active')) figure.toggleAttribute('data-active', active);
        const scale = 1 + (baseCfg.scale - 1) * state.lift;
        const rx = state.rx;
        const ry = state.ry;
        const radiansX = (rx * Math.PI) / 180;
        const radiansY = (ry * Math.PI) / 180;
        bodyEl.style.transform = `translate3d(0, ${state.ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
        bodyEl.style.opacity = opacity < 1 ? smoother(opacity).toFixed(3) : '';
        bodyEl.style.setProperty('--tc-px', (Math.sin(radiansY) * baseCfg.parallax).toFixed(4));
        bodyEl.style.setProperty('--tc-py', (-Math.sin(radiansX) * baseCfg.parallax).toFixed(4));
        const reach = Math.max(amplitude, 1);
        bodyEl.style.setProperty('--tc-gx', `${(50 + (ry / reach) * 46).toFixed(2)}%`);
        bodyEl.style.setProperty('--tc-gy', `${(50 - (rx / reach) * 46).toFixed(2)}%`);
        const energy = Math.min(1, Math.hypot(rx, ry) / reach);
        bodyEl.style.setProperty(
          '--tc-glare',
          (baseCfg.glare * Math.max(state.lift, energy) * (opacity < 1 ? smoother(opacity) : 1)).toFixed(3)
        );

        const offsetX = -Math.sin(radiansY) * 22;
        const offsetY = 12 + 16 * state.lift + Math.sin(radiansX) * 18 - state.ty * 0.6;
        const spread = scale * (0.86 + 0.04 * state.lift);
        shadowEl.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) scale(${spread.toFixed(4)})`;
        shadowEl.style.opacity = (baseCfg.shadow * (opacity < 1 ? smoother(opacity) : 1) * (0.45 + 0.55 * state.lift)).toFixed(3);

        if (captionEl) {
          const show = baseCfg.showTooltip && hovering ? 1 : 0;
          busy = step(state, 'shown', show, 16, 1, dt) || busy;
          const follow = 1 - Math.exp(-dt / 0.035);
          state.tx += (pointer.x - state.tx) * follow;
          state.tyy += (pointer.y - state.tyy) * follow;
          if (Math.abs(pointer.x - state.tx) + Math.abs(pointer.y - state.tyy) > 0.2) busy = true;
          pointer.vx *= Math.exp(-dt / 0.08);
          busy = step(state, 'tip', reduced ? 0 : clampVal(-pointer.vx * 0.012, -14, 14), 18, 0.62, dt) || busy;
          captionEl.style.transform = `translate3d(${state.tx.toFixed(1)}px, ${state.tyy.toFixed(1)}px, 0) rotate(${state.tip.toFixed(2)}deg)`;
          captionEl.style.opacity = Math.max(0, state.shown).toFixed(3);
        }

        if ((busy || (!settle && baseCfg.intro)) && visible) raf = requestAnimationFrame(frame);
      };

      const wake = () => {
        if (raf || !visible) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      };

      const locate = event => {
        const rect = figure.getBoundingClientRect();
        return {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
          width: Math.max(1, rect.width),
          height: Math.max(1, rect.height)
        };
      };

      const track = event => {
        const spot = locate(event, figure);
        const now = performance.now();
        const elapsed = Math.max(8, now - (pointer.last || now - 16)) / 1000;
        const dx = spot.x - pointer.x;
        pointer.vx += (dx / elapsed - pointer.vx) * 0.5;
        pointer.last = now;
        pointer.x = spot.x;
        pointer.y = spot.y;
        pointer.nx = clampVal((spot.x - spot.width / 2) / (spot.width / 2), -1, 1);
        pointer.ny = clampVal((spot.y - spot.height / 2) / (spot.height / 2), -1, 1);
      };

      const askMotion = () => {
        if (!baseCfg.gyroscope || !coarse || tilt.asked) return;
        tilt.asked = true;
        const req = window.DeviceOrientationEvent?.requestPermission;
        if (typeof req === 'function') req.call(window.DeviceOrientationEvent).catch(() => {});
      };

      figure.addEventListener('pointerenter', event => {
        pointer.inside = true;
        pointer.mouse = event.pointerType === 'mouse' || event.pointerType === 'pen';
        const spot = locate(event);
        pointer.x = spot.x;
        pointer.y = spot.y;
        state.tx = spot.x;
        state.tyy = spot.y;
        pointer.vx = 0;
        track(event);
        wake();
      });

      figure.addEventListener('pointermove', event => {
        pointer.mouse = event.pointerType === 'mouse' || event.pointerType === 'pen';
        if (!pointer.inside && pointer.mouse) {
          pointer.inside = true;
          const spot = locate(event);
          pointer.x = spot.x;
          pointer.y = spot.y;
          state.tx = spot.x;
          state.tyy = spot.y;
          pointer.vx = 0;
        }
        track(event);
        wake();
      });

      figure.addEventListener('pointerleave', () => {
        pointer.inside = false;
        pointer.vx = 0;
        wake();
      });

      figure.addEventListener('pointerdown', event => {
        press.active = true;
        pointer.mouse = event.pointerType === 'mouse' || event.pointerType === 'pen';
        if (!pointer.mouse) {
          pointer.inside = true;
          track(event);
        }
        askMotion();
        wake();
      });

      window.addEventListener('pointerup', event => {
        if (!press.active) return;
        press.active = false;
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') pointer.inside = false;
        wake();
      }, { passive: true });

      window.addEventListener('deviceorientation', event => {
        if (event.gamma == null || event.beta == null) return;
        tilt.gamma = event.gamma;
        tilt.beta = event.beta;
        if (!tilt.calibrated) {
          tilt.baseGamma = event.gamma;
          tilt.baseBeta = event.beta;
          tilt.calibrated = true;
        }
        tilt.live = coarse;
        wake();
      });

      new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (visible) {
          figure.classList.add('is-visible');
          if (!entered && introAt < 0) introAt = performance.now() + introDelay;
          wake();
        }
      }, { rootMargin: '140px 0px' }).observe(figure);

      wake();
    });

    return tiltEls;
  };

  /* ========================================================================
     13. BOUNCE CARDS (React Bits Spring Fanned Deck for #why-aventro)
     ======================================================================== */
  window.initBounceCards = function initBounceCards(container, options = {}) {
    if (!container || container.dataset.bounceCardsInit === '1') return null;
    const rawCards = Array.from(container.querySelectorAll(options.cardSelector || '.why-card'));
    if (!rawCards.length) return null;
    container.dataset.bounceCardsInit = '1';

    const PATTERN = [1, 0.5, -0.3, -1, 0.2, 0.75, -0.6, 0.35, -0.85, 0.1];
    const clampVal = (v, min, max) => Math.min(max, Math.max(min, v));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const count = rawCards.length;
    const middle = (count - 1) / 2;
    const reach = Math.max(1, middle);

    container.classList.add('bounce-cards', 'why-bounce-deck');
    const borderWidth = Math.max(0, options.borderWidth ?? 4);
    const borderColor = options.borderColor ?? '#FFFFFF';
    const radius = Math.max(0, options.radius ?? 24);
    const shadowOn = options.shadow ?? true;

    container.style.setProperty('--bounce-cards-border', `${borderWidth}px`);
    container.style.setProperty('--bounce-cards-border-color', borderColor);
    container.style.setProperty('--bounce-cards-radius', `${radius}px`);
    container.style.setProperty(
      '--bounce-cards-shadow',
      shadowOn ? '0 1px 2px rgba(10, 27, 61, 0.1), 0 10px 28px -6px rgba(10, 27, 61, 0.22)' : 'none'
    );
    container.style.setProperty(
      '--bounce-cards-shadow-active',
      shadowOn ? '0 2px 4px rgba(10, 27, 61, 0.14), 0 22px 44px -10px rgba(10, 27, 61, 0.34)' : 'none'
    );

    const cardEls = rawCards.map((el, i) => {
      el.classList.remove('scroll-fade', 'stagger-1', 'stagger-2', 'stagger-3', 'stagger-4', 'is-visible');
      el.classList.add('bounce-cards__card', 'why-bounce-card', 'cursor-target', 'bounce-cards__card--clickable');
      el.setAttribute('role', 'button');
      el.setAttribute('tabIndex', '0');
      const titleText = el.querySelector('.why-title')?.textContent?.trim();
      el.setAttribute('aria-label', titleText || `Card ${i + 1}`);
      el.removeAttribute('data-cursor-label');
      el.style.zIndex = String(i + 1);
      return el;
    });

    const cfg = {
      slots: [],
      cardW: 248,
      cardH: 296,
      pushDistance: 105,
      hoverScale: clampVal(options.hoverScale ?? 1.07, 0.5, 2),
      delay: Math.max(0, options.animationDelay ?? 0.12),
      stagger: Math.max(0, options.animationStagger ?? 0.08),
      bounciness: clampVal(options.bounciness ?? 0.6, 0, 1),
      enableHover: options.enableHover ?? true
    };

    const measure = () => {
      const w = Math.max(300, container.clientWidth || 320);
      let spread;
      let rotation;
      let arc;
      let deckH;
      if (w >= 960) {
        cfg.cardW = 248;
        cfg.cardH = 296;
        spread = Math.min(205, Math.max(150, (w - cfg.cardW - 60) / Math.max(1, count - 1)));
        cfg.pushDistance = 105;
        rotation = options.rotation ?? 9;
        arc = options.arc ?? 14;
        deckH = 380;
      } else if (w > 640) {
        cfg.cardW = 212;
        cfg.cardH = 286;
        spread = Math.max(96, (w - cfg.cardW - 28) / Math.max(1, count - 1));
        cfg.pushDistance = 72;
        rotation = Math.min(options.rotation ?? 9, 8);
        arc = 12;
        deckH = 356;
      } else {
        cfg.cardW = Math.min(210, Math.max(178, w - 120));
        cfg.cardH = 276;
        spread = Math.max(34, Math.min(54, (w - cfg.cardW - 12) / Math.max(1, count - 1)));
        cfg.pushDistance = 52;
        rotation = 7;
        arc = 10;
        deckH = 340;
      }

      container.style.setProperty('--bounce-cards-width', `${cfg.cardW}px`);
      container.style.setProperty('--bounce-cards-height', `${cfg.cardH}px`);
      container.style.setProperty('--bounce-deck-height', `${deckH}px`);

      cfg.slots = cardEls.map((_, i) => {
        const offset = i - middle;
        return {
          x: offset * spread,
          y: arc * Math.pow(offset / reach, 2),
          rotate: rotation * PATTERN[i % PATTERN.length]
        };
      });
    };

    measure();

    const bodies = cardEls.map((_, i) => {
      const slot = cfg.slots[i] ?? { x: 0, y: 0, rotate: 0 };
      return {
        x: slot.x,
        y: slot.y,
        rotate: slot.rotate,
        scale: reduce ? 1 : 0,
        vx: 0,
        vy: 0,
        vr: 0,
        vs: 0
      };
    });

    const state = { hovered: -1, time: 0, layer: -1, entered: reduce };
    let raf = 0;
    let last = performance.now();

    const step = (value, velocity, target, stiffness, damping, dt) => {
      const next = velocity + ((target - value) * stiffness - velocity * damping) * dt;
      return [value + next * dt, next];
    };

    const frame = now => {
      raf = 0;
      const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
      last = now;
      if (state.entered) state.time += dt;

      const hovered = cfg.enableHover ? state.hovered : -1;
      const popStiffness = 170;
      const popDamping = 2 * (1 - 0.85 * cfg.bounciness) * Math.sqrt(popStiffness);
      const moveStiffness = 210;
      const moveDamping = 2 * (reduce ? 1 : 0.72) * Math.sqrt(moveStiffness);
      const substeps = Math.ceil(dt / (1 / 240));
      const h = dt / substeps;
      let moving = 0;

      for (let i = 0; i < cardEls.length; i++) {
        const el = cardEls[i];
        const card = bodies[i];
        const slot = cfg.slots[i];
        const appeared = reduce || (state.entered && state.time >= cfg.delay + i * cfg.stagger);
        let targetX = slot.x;
        let targetY = slot.y;
        let targetRotate = slot.rotate;
        let targetScale = appeared ? 1 : 0;

        if (hovered >= 0 && appeared) {
          if (i === hovered) {
            targetY = slot.y - cfg.cardH * 0.04;
            targetRotate = 0;
            targetScale = cfg.hoverScale;
          } else {
            targetX = slot.x + Math.sign(i - hovered) * cfg.pushDistance;
          }
        }

        for (let k = 0; k < substeps; k++) {
          [card.x, card.vx] = step(card.x, card.vx, targetX, moveStiffness, moveDamping, h);
          [card.y, card.vy] = step(card.y, card.vy, targetY, moveStiffness, moveDamping, h);
          [card.rotate, card.vr] = step(card.rotate, card.vr, targetRotate, moveStiffness, moveDamping, h);
          if (reduce) {
            card.scale = targetScale;
            card.vs = 0;
          } else {
            [card.scale, card.vs] = step(card.scale, card.vs, targetScale, popStiffness, popDamping, h);
          }
        }

        moving +=
          Math.abs(card.vx) +
          Math.abs(card.vy) +
          Math.abs(card.vr) +
          Math.abs(card.vs) * 100 +
          Math.abs(targetX - card.x) +
          Math.abs(targetY - card.y) +
          Math.abs(targetRotate - card.rotate) +
          Math.abs(targetScale - card.scale) * 100 +
          (state.entered && !appeared ? 1 : 0);

        el.style.transform = `translate(-50%, -50%) translate3d(${card.x.toFixed(2)}px, ${card.y.toFixed(2)}px, 0) rotate(${card.rotate.toFixed(3)}deg) scale(${Math.max(0, card.scale).toFixed(4)})`;
      }

      if (state.layer !== hovered) {
        state.layer = hovered;
        cardEls.forEach((el, i) => {
          el.style.zIndex = i === hovered ? String(cardEls.length + 1) : String(i + 1);
          el.toggleAttribute('data-active', i === hovered);
        });
      }

      if (moving > 0.02) raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const pick = event => {
      const rect = container.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const py = event.clientY - rect.top - rect.height / 2;
      let best = -1;
      let distance = Infinity;
      cfg.slots.forEach((slot, i) => {
        const gap = Math.abs(px - slot.x);
        if (gap < distance) {
          distance = gap;
          best = i;
        }
      });
      if (best < 0) return -1;
      const slot = cfg.slots[best];
      const halfW = cfg.cardW / 2;
      const halfH = cfg.cardH / 2;
      if (Math.abs(py - slot.y) > halfH + 14 || distance > halfW + 14) return -1;
      if (state.hovered >= 0 && state.hovered !== best) {
        const current = cfg.slots[state.hovered];
        if (current && Math.abs(px - current.x) - distance < 8) return state.hovered;
      }
      return best;
    };

    container.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const next = pick(event);
      if (next !== state.hovered) {
        state.hovered = next;
        wake();
      }
    });

    container.addEventListener('pointerleave', () => {
      if (state.hovered !== -1) {
        state.hovered = -1;
        wake();
      }
    });

    container.addEventListener('click', event => {
      const index = pick(event);
      if (index < 0) {
        if (state.hovered !== -1) {
          state.hovered = -1;
          wake();
        }
        return;
      }
      if (event.pointerType === 'touch' || window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) {
        state.hovered = state.hovered === index ? -1 : index;
      } else {
        state.hovered = index;
      }
      const card = bodies[index];
      if (card && !reduce) card.vs -= 2.2;
      wake();
    });

    container.addEventListener('focusin', event => {
      const index = cardEls.indexOf(event.target.closest('.bounce-cards__card'));
      if (index >= 0) {
        state.hovered = index;
        wake();
      }
    });

    container.addEventListener('focusout', () => {
      if (state.hovered !== -1) {
        state.hovered = -1;
        wake();
      }
    });

    container.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const index = cardEls.indexOf(event.target.closest('.bounce-cards__card'));
      if (index < 0) return;
      event.preventDefault();
      state.hovered = state.hovered === index ? -1 : index;
      if (bodies[index] && !reduce) bodies[index].vs -= 2.2;
      wake();
    });

    new ResizeObserver(() => {
      measure();
      wake();
    }).observe(container);

    new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting) && !state.entered) {
          state.entered = true;
          state.time = 0;
          container.querySelectorAll('[data-mask-rise]').forEach(el => el.classList.add('is-revealed'));
          wake();
        }
      },
      { threshold: 0.08 }
    ).observe(container);

    wake();
    return cardEls;
  };

  /* ========================================================================
     14. MASK RISE WORD-LEVEL REVEAL ANIMATION
     ======================================================================== */
  window.initMaskRiseText = function initMaskRiseText(selector, options = {}) {
    const els = Array.from(document.querySelectorAll(selector));
    if (!els.length) return [];
    const stagger = options.stagger ?? 40;
    const baseDelay = options.baseDelay ?? 0;

    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const targetEl = entry.target;
            if (targetEl.hasAttribute('data-mask-rise')) {
              targetEl.classList.add('is-revealed');
            } else {
              targetEl.querySelectorAll('[data-mask-rise]').forEach(child => child.classList.add('is-revealed'));
            }
            io.unobserve(targetEl);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -10px 0px' }
    );

    const observedContainers = new Set();

    els.forEach(el => {
      if (el.dataset.maskRiseInit === '1') return;
      el.dataset.maskRiseInit = '1';
      el.setAttribute('data-mask-rise', '1');
      const raw = el.textContent.replace(/\s+/g, ' ').trim();
      if (!raw) return;
      const words = raw.split(' ');
      el.textContent = '';
      words.forEach((word, i) => {
        const clip = document.createElement('span');
        clip.className = 'mask-rise-clip';
        const inner = document.createElement('span');
        inner.className = 'mask-rise-inner';
        inner.style.setProperty('--mr-delay', `${baseDelay + i * stagger}ms`);
        inner.textContent = word;
        clip.appendChild(inner);
        el.appendChild(clip);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      const deckHost = el.closest('.bounce-cards');
      if (deckHost) {
        if (!observedContainers.has(deckHost)) {
          observedContainers.add(deckHost);
          io.observe(deckHost);
        }
      } else {
        io.observe(el);
      }
    });

    return els;
  };
})();
