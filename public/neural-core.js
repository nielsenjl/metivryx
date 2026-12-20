/*!
 * METIVRYX Neural Core — prototype v0.1
 * A dependency-free WebGL 3D particle sphere with neural connections,
 * orbiting nodes, a scanning band and five application-driven states.
 *
 * Usage (custom element):
 *   <metivryx-neural-core state="idle"> ...static poster markup... </metivryx-neural-core>
 *   el.state = 'analyzing'; el.progress = 0.4; el.paused = true;
 *
 * Usage (function):
 *   const core = createNeuralCore(hostElement, { state: 'idle', quality: 'auto' });
 *   core.setState('optimizing'); core.destroy();
 *
 * The component never invents progress: it only shows the state it is given.
 */

const TAU = Math.PI * 2;
export const STATES = ['idle', 'analyzing', 'optimizing', 'complete', 'error'];

// Visual targets per state. Values are eased toward, never jumped to.
const PRESET = {
  idle:       { spin: TAU / 38, scan: 0, seq: 0.18, tight: 0,   wave: 0, ring: 1,   dim: 0, glow: 1 },
  analyzing:  { spin: TAU / 20, scan: 1, seq: 1,    tight: 0,   wave: 0, ring: 1.6, dim: 0, glow: 1.12 },
  optimizing: { spin: TAU / 11, scan: 0, seq: 0.45, tight: 1,   wave: 1, ring: 2.6, dim: 0, glow: 1.22 },
  complete:   { spin: TAU / 32, scan: 0, seq: 0,    tight: 0.4, wave: 0, ring: 0.9, dim: 0, glow: 1.15 },
  error:      { spin: 0,        scan: 0, seq: 0,    tight: 0,   wave: 0, ring: 0,   dim: 1, glow: 0.5 },
};

const TIERS = [
  { name: 'low',    dust: 420,  hubs: 56,  dpr: 1 },
  { name: 'medium', dust: 820,  hubs: 80,  dpr: 1.5 },
  { name: 'high',   dust: 1150, hubs: 104, dpr: 2 },
];

// Brand palette (linear-ish 0..1). Neural Blue, Quantum Violet, cyan highlight.
const COL_A = [0.141, 0.333, 1.0];   // #2455FF
const COL_B = [0.529, 0.231, 1.0];   // #873BFF
const COL_C = [0.18, 0.80, 1.0];     // cyan highlight seen in the logo concepts

const DIST = 4.2;        // camera distance
const VIEW_TILT = 0.32;  // radians, shows a little of the top of the sphere

const RINGS = [
  { r: 1.34, incl: 0.30, roll: -0.22, prec: 0.05,  speed: 0.075, a: COL_C, b: COL_B, nodes: 2 },
  { r: 1.46, incl: 0.52, roll: 0.34,  prec: -0.035, speed: -0.055, a: COL_B, b: COL_A, nodes: 2 },
  { r: 1.24, incl: 0.86, roll: 0.12,  prec: 0.025, speed: 0.095, a: COL_A, b: COL_C, nodes: 1 },
];

/* ---------------- small math helpers (column-major mat3) ---------------- */
const rx = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; };
const ry = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
const rz = t => { const c = Math.cos(t), s = Math.sin(t); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
function mul(a, b) {
  const o = new Array(9);
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++)
    o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}
const apply = (m, v) => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];
const scl = (m, s) => m.map(x => x * s);

function rng(seed) { // mulberry32: deterministic so every visit looks the same
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fibonacci(n, jitter, rand) {
  const pts = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = ga * i;
    let p = [Math.cos(th) * r, y, Math.sin(th) * r];
    if (jitter) {
      p = p.map(v => v + (rand() - 0.5) * jitter);
      const l = Math.hypot(...p); p = p.map(v => v / l);
    }
    pts.push(p);
  }
  return pts;
}

/* ---------------- geometry ---------------- */
function buildGeometry(tier) {
  const rand = rng(0x4D455449); // "METI"
  // Dust: the dotted shell. Shuffled so drawing the first N gives an even subset.
  const dust = fibonacci(tier.dust, 0.012, rand);
  for (let i = dust.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [dust[i], dust[j]] = [dust[j], dust[i]]; }
  const dustArr = new Float32Array(dust.length * 7);
  dust.forEach((p, i) => dustArr.set([...p, rand(), rand(), 0.75 + rand() * 0.5, rand()], i * 7));

  // Hubs: the larger neural nodes, connected to their nearest neighbours.
  const hubs = fibonacci(tier.hubs, 0.16, rand);
  const phase = p => { // spiral order used for "nodes illuminate in sequence"
    const lon = (Math.atan2(p[2], p[0]) + Math.PI) / TAU;
    return (lon + (p[1] + 1) * 0.25) % 1;
  };
  const hubData = hubs.map(p => [rand(), rand(), 2.2 + rand() * 1.3, phase(p)]);
  const hubArr = new Float32Array(hubs.length * 7);
  hubs.forEach((p, i) => hubArr.set([...p, ...hubData[i]], i * 7));

  const edges = new Set(), K = 3;
  hubs.forEach((p, i) => {
    hubs.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
      .filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, K)
      .forEach(([j]) => edges.add(i < j ? i + ':' + j : j + ':' + i));
  });
  const lineArr = new Float32Array(edges.size * 2 * 8);
  let o = 0;
  for (const e of edges) {
    const [i, j] = e.split(':').map(Number);
    const ph = (hubData[i][3] + hubData[j][3]) / 2;
    for (const k of [i, j]) { lineArr.set([...hubs[k], ...hubData[k], ph], o); o += 8; }
  }

  // Unit circle in the XZ plane, used by orbits, scan ring and pulse ring.
  const SEG = 160, ring = new Float32Array((SEG + 1) * 4);
  for (let i = 0; i <= SEG; i++) { const t = i / SEG; ring.set([Math.cos(t * TAU), 0, Math.sin(t * TAU), t], i * 4); }

  return { dustArr, dustCount: dust.length, hubArr, hubCount: hubs.length, lineArr, lineCount: edges.size * 2, ring, ringCount: SEG + 1 };
}

/* ---------------- shaders ---------------- */
const COMMON = `
precision highp float;
attribute vec3 aPos; attribute vec4 aData;
uniform mat3 uRot; uniform vec2 uScale; uniform vec3 uScanAx;
uniform float uDist, uTime, uAsm, uBreath, uTight, uPulse, uScanY, uScan, uSeq, uSeqK, uWave, uDim;
uniform vec3 uA, uB, uC;
varying vec3 vCol; varying float vA;
vec3 place(out float glow) {
  float jit = (aData.x - .5) * .07 * (1. - uTight);
  float r = 1. + jit + uBreath * .012 * sin(uTime * 1.1 + aData.y * 6.2831) + uPulse * .09;
  vec3 sc = normalize(aPos + (aData.yxw - .5) * 1.7) * (1.8 + aData.x * 1.8);
  float a = clamp(uAsm * 1.7 - aData.y * .7, 0., 1.); a = a * a * (3. - 2. * a);
  vec3 w = uRot * mix(sc, aPos * r, a);
  float d = (dot(w, uScanAx) - uScanY) * 9.;
  float band = uScan * exp(-d * d);
  float seq = uSeq * uSeqK * pow(max(0., sin(uTime * 1.7 - aData.w * 25.1327)), 14.);
  float wave = uWave * .5 * (1. + sin(uTime * 4. - (1. - w.z) * 6.));
  glow = band * 1.6 + seq * 1.4 + wave * .35 + uPulse * .8;
  return w;
}
vec4 project(vec3 w) { return vec4(w.x * uScale.x, w.y * uScale.y, 0., uDist - w.z); }
vec3 tint(vec3 w, float depth) {
  float t = clamp(.5 + .45 * (w.x - w.y * .6), 0., 1.);
  vec3 c = mix(uA, uB, t);
  c = mix(c, uC, (1. - t) * .4 * depth);
  vec3 g = vec3(dot(c, vec3(.3, .5, .2))) * vec3(.72, .8, 1.);
  return mix(c, g * .8, uDim * .75);
}`;

const POINT_VS = COMMON + `
uniform float uPx, uSize;
void main() {
  float g; vec3 w = place(g);
  float depth = clamp(.5 + .5 * w.z, 0., 1.);
  vec4 p = project(w); gl_Position = p;
  gl_PointSize = max(1., aData.z * uSize * (.55 + .7 * depth) * (1. + g * .8) * uPx / p.w);
  vCol = tint(w, depth) * (1.25 + g);
  vA = (.22 + 1.1 * depth * depth) * (1. - uDim * .35);
}`;

const POINT_FS = `
precision mediump float;
varying vec3 vCol; varying float vA;
void main() {
  vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.;
  if (r > 1.) discard;
  float a = (exp(-r * 3.2) * .8 + .6 * exp(-r * 18.)) * vA;
  gl_FragColor = vec4(vCol * a, a);
}`;

const LINE_VS = COMMON + `
attribute float aPh;
void main() {
  float g; vec3 w = place(g);
  float depth = clamp(.5 + .5 * w.z, 0., 1.);
  gl_Position = project(w);
  float s = uSeq * pow(max(0., sin(uTime * 1.7 - aPh * 25.1327)), 10.);
  vCol = tint(w, depth);
  vA = (.07 + .36 * depth * depth) * (1. + g * .9 + s * 2.2) * (1. - uDim * .45);
}`;

const FLAT_FS = `
precision mediump float;
varying vec3 vCol; varying float vA;
void main() { gl_FragColor = vec4(vCol * vA, vA); }`;

// Orbits, scan ring and pulse ring: a transformed unit circle with a comet trail.
const RING_VS = `
precision highp float;
attribute vec3 aP; attribute float aT;
uniform mat3 uM; uniform vec3 uOff; uniform vec2 uScale; uniform float uDist, uAlpha, uHead, uTrail, uDim;
uniform vec3 uA, uB;
varying vec3 vCol; varying float vA;
void main() {
  vec3 w = uM * aP + uOff;
  gl_Position = vec4(w.x * uScale.x, w.y * uScale.y, 0., uDist - w.z);
  float depth = clamp(.5 + .5 * w.z / 1.5, 0., 1.);
  float k = fract(uHead - aT);
  vec3 c = mix(uA, uB, abs(aT * 2. - 1.));
  vCol = mix(c, vec3(dot(c, vec3(.33))) * .8, uDim * .75);
  vA = uAlpha * (.35 + .65 * depth) * mix(1., .32 + 1.2 * exp(-k * 6.), uTrail);
}`;

// Orbit nodes: positions computed on the CPU each frame (only a handful).
const SPRITE_VS = `
precision highp float;
attribute vec3 aP; attribute vec4 aC; attribute float aS;
uniform vec2 uScale; uniform float uDist, uPx;
varying vec3 vCol; varying float vA;
void main() {
  vec4 p = vec4(aP.x * uScale.x, aP.y * uScale.y, 0., uDist - aP.z);
  gl_Position = p;
  float depth = clamp(.5 + .5 * aP.z / 1.5, 0., 1.);
  gl_PointSize = aS * uPx * (.6 + .6 * depth) / p.w;
  vCol = aC.rgb; vA = aC.a * (.35 + .65 * depth);
}`;

/* ---------------- WebGL plumbing ---------------- */
function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, a = {};
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  for (let i = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i--;) { const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n); }
  return { p, u: new Proxy(u, { get: (t, k) => t[k] ?? null }), a };
}

function buffer(gl, data, usage = gl.STATIC_DRAW) {
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b;
}

// layout: [[name, size], ...] interleaved floats
function bindAttribs(gl, prog, buf, layout, enabled) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const stride = layout.reduce((s, [, n]) => s + n, 0) * 4;
  let off = 0;
  for (const [name, n] of layout) {
    const loc = prog.a[name];
    if (loc !== undefined && loc >= 0) {
      gl.enableVertexAttribArray(loc); enabled.add(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off);
    }
    off += n * 4;
  }
}

function pickTier(quality) {
  const idx = { low: 0, medium: 1, high: 2 }[quality];
  if (idx !== undefined) return idx;
  const nav = navigator, mem = nav.deviceMemory || 4, cores = nav.hardwareConcurrency || 4;
  if (nav.connection?.saveData || mem <= 2 || cores <= 2) return 0;
  const coarse = matchMedia('(pointer: coarse)').matches;
  return !coarse && cores >= 8 && mem >= 8 ? 2 : 1;
}

/* ---------------- the component ---------------- */
export function createNeuralCore(host, opts = {}) {
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const onStats = opts.onStats || (() => {});
  let state = STATES.includes(opts.state) ? opts.state : 'idle';
  let quality = opts.quality || 'auto';
  let tierIdx = pickTier(quality);
  let userPaused = !!opts.paused, userPlay = false; // userPlay overrides reduced motion
  let visible = !document.hidden, onscreen = true, lost = false, destroyed = false;

  const canvas = document.createElement('canvas');
  canvas.className = 'nc-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'default' });
  const api = {
    setState(s) {}, setProgress() {}, setQuality() {}, pause() {}, resume() {}, destroy() { canvas.remove(); },
    get state() { return state; }, get supported() { return !!gl; },
  };
  if (!gl) { host.dataset.fallback = 'webgl'; return api; }

  let P, geo, buf, dustDraw, enabled = new Set(), spriteBuf, spriteData;
  function init() {
    P = {
      pt: program(gl, POINT_VS, POINT_FS),
      ln: program(gl, LINE_VS, FLAT_FS),
      ring: program(gl, RING_VS, FLAT_FS),
      spr: program(gl, SPRITE_VS, POINT_FS),
    };
    geo = buildGeometry(TIERS[tierIdx]);
    buf = { dust: buffer(gl, geo.dustArr), hubs: buffer(gl, geo.hubArr), lines: buffer(gl, geo.lineArr), ring: buffer(gl, geo.ring) };
    dustDraw = geo.dustCount;
    spriteData = new Float32Array(16 * 8);
    spriteBuf = buffer(gl, spriteData, gl.DYNAMIC_DRAW);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); // additive glow, order independent
  }
  try { init(); } catch (e) { console.warn('[neural-core]', e); host.dataset.fallback = 'shader'; canvas.remove(); return api; }

  // Eased visual parameters
  const cur = { ...PRESET[state] }, tgt = { ...PRESET[state] };
  let time = 0, spin = 0, ringClock = 0, asm = 0, pulseT = 9, scanPhase = 0;
  let px = 0, py = 0, tpx = 0, tpy = 0, dragVel = 0, dragging = false, lastX = 0, lastY = 0, dragTilt = 0;
  let raf = 0, last = 0, frames = [], fpsAvg = 60, downgrades = 0;
  let cssW = 1, cssH = 1, dpr = 1;

  function resize() {
    const r = host.getBoundingClientRect();
    cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
    dpr = Math.min(devicePixelRatio || 1, TIERS[tierIdx].dpr);
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (!raf) draw();
  }

  function scaleVec() {
    const aspect = cssW / cssH, f = 0.9 * DIST / 1.55;
    return aspect >= 1 ? [f / aspect, f] : [f, f * aspect];
  }

  function draw() {
    if (lost || destroyed) return;
    const S = scaleVec(), view = rx(VIEW_TILT + py + dragTilt);
    const rot = mul(view, ry(spin + px));
    const sizePx = dpr * Math.min(cssW, cssH) / 520;
    const scanAx = apply(rx(VIEW_TILT), [0, 1, 0]);
    const scanY = Math.sin(scanPhase) * 1.02;
    const pulseP = pulseT / 1.3, pulse = pulseP < 1 ? Math.sin(Math.PI * pulseP) ** 2 * (1 - pulseP * 0.5) : 0;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const off = () => { for (const l of enabled) gl.disableVertexAttribArray(l); enabled.clear(); };

    const common = (pr, seqK) => {
      const u = pr.u;
      gl.useProgram(pr.p);
      gl.uniformMatrix3fv(u.uRot, false, rot);
      gl.uniform2fv(u.uScale, S); gl.uniform3fv(u.uScanAx, scanAx);
      gl.uniform1f(u.uDist, DIST); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uAsm, asm);
      gl.uniform1f(u.uBreath, 1 - cur.dim); gl.uniform1f(u.uTight, cur.tight); gl.uniform1f(u.uPulse, pulse);
      gl.uniform1f(u.uScanY, scanY); gl.uniform1f(u.uScan, cur.scan); gl.uniform1f(u.uSeq, cur.seq);
      gl.uniform1f(u.uSeqK, seqK); gl.uniform1f(u.uWave, cur.wave); gl.uniform1f(u.uDim, cur.dim);
      gl.uniform3fv(u.uA, COL_A); gl.uniform3fv(u.uB, COL_B); gl.uniform3fv(u.uC, COL_C);
    };

    // 1. connections
    common(P.ln, 1);
    bindAttribs(gl, P.ln, buf.lines, [['aPos', 3], ['aData', 4], ['aPh', 1]], enabled);
    gl.drawArrays(gl.LINES, 0, geo.lineCount); off();

    // 2. dust + 3. hubs
    common(P.pt, 0.3);
    gl.uniform1f(P.pt.u.uPx, sizePx);
    gl.uniform1f(P.pt.u.uSize, 15);
    bindAttribs(gl, P.pt, buf.dust, [['aPos', 3], ['aData', 4]], enabled);
    gl.drawArrays(gl.POINTS, 0, dustDraw); off();
    gl.uniform1f(P.pt.u.uSeqK, 1);
    gl.uniform1f(P.pt.u.uSize, 15);
    bindAttribs(gl, P.pt, buf.hubs, [['aPos', 3], ['aData', 4]], enabled);
    gl.drawArrays(gl.POINTS, 0, geo.hubCount); off();

    // 4. orbit rings + scan ring + pulse ring
    const R = P.ring, u = R.u;
    gl.useProgram(R.p);
    gl.uniform2fv(u.uScale, S); gl.uniform1f(u.uDist, DIST); gl.uniform1f(u.uDim, cur.dim);
    bindAttribs(gl, R, buf.ring, [['aP', 3], ['aT', 1]], enabled);
    const ringAsm = Math.min(1, Math.max(0, asm * 1.6 - 0.5));
    let si = 0;
    RINGS.forEach((g, i) => {
      const prec = g.prec * ringClock * 6 + i * 2.1;
      const M = mul(view, mul(ry(prec), mul(rz(g.roll), rx(g.incl))));
      const head = ((g.speed * ringClock) % 1 + 1) % 1;
      gl.uniformMatrix3fv(u.uM, false, scl(M, g.r * (0.7 + 0.3 * ringAsm)));
      gl.uniform3fv(u.uOff, [0, 0, 0]);
      gl.uniform1f(u.uAlpha, 0.85 * ringAsm * (1 - cur.dim * 0.5)); gl.uniform1f(u.uHead, g.speed >= 0 ? head : 1 - head);
      gl.uniform1f(u.uTrail, 1); gl.uniform3fv(u.uA, g.a); gl.uniform3fv(u.uB, g.b);
      gl.drawArrays(gl.LINE_STRIP, 0, geo.ringCount);
      // orbit nodes ride the ring heads
      for (let n = 0; n < g.nodes; n++) {
        const th = ((g.speed >= 0 ? head : 1 - head) + n / g.nodes) * TAU;
        const p = apply(M, [Math.cos(th) * g.r, 0, Math.sin(th) * g.r]);
        const c = g.a, a = ringAsm * (1 - cur.dim * 0.6);
        spriteData.set([...p, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3, a, n ? 26 : 38], si * 8); si++;
      }
    });
    // scan ring: a latitude circle that follows the scan band
    if (cur.scan > 0.01) {
      const rr = Math.sqrt(Math.max(0, 1 - scanY * scanY)) * 1.015;
      const M = mul(rx(VIEW_TILT), [rr, 0, 0, 0, 1, 0, 0, 0, rr]);
      gl.uniformMatrix3fv(u.uM, false, M);
      gl.uniform3fv(u.uOff, scanAx.map(v => v * scanY));
      gl.uniform1f(u.uAlpha, 0.9 * cur.scan); gl.uniform1f(u.uTrail, 0);
      gl.uniform3fv(u.uA, COL_C); gl.uniform3fv(u.uB, [0.85, 0.9, 1]);
      gl.drawArrays(gl.LINE_STRIP, 0, geo.ringCount);
    }
    // completion pulse: one ring expanding outward, facing the viewer
    if (pulseP < 1) {
      const rr = 1.02 + pulseP * 1.0;
      gl.uniformMatrix3fv(u.uM, false, [rr, 0, 0, 0, 0, rr, 0, -rr, 0]);
      gl.uniform3fv(u.uOff, [0, 0, 0]);
      gl.uniform1f(u.uAlpha, (1 - pulseP) ** 2 * 1.2); gl.uniform1f(u.uTrail, 0);
      gl.uniform3fv(u.uA, COL_C); gl.uniform3fv(u.uB, COL_B);
      gl.drawArrays(gl.LINE_STRIP, 0, geo.ringCount);
    }
    off();

    // 5. orbit node sprites
    const Sp = P.spr;
    gl.useProgram(Sp.p);
    gl.uniform2fv(Sp.u.uScale, S); gl.uniform1f(Sp.u.uDist, DIST); gl.uniform1f(Sp.u.uPx, sizePx);
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteData.subarray(0, si * 8));
    bindAttribs(gl, Sp, spriteBuf, [['aP', 3], ['aC', 4], ['aS', 1]], enabled);
    gl.drawArrays(gl.POINTS, 0, si); off();

    if (!host.dataset.ready) host.dataset.ready = '1';
  }

  function step(dt) {
    const k = 1 - Math.exp(-dt / 0.22); // ~600 ms to settle
    for (const key in tgt) cur[key] += (tgt[key] - cur[key]) * k;
    const live = 1 - cur.dim * 0.9;
    time += dt * live;
    asm = Math.min(1, asm + dt / 1.8);
    if (!dragging) { dragVel *= Math.exp(-dt * 2.5); dragTilt *= Math.exp(-dt * 1.5); }
    spin += cur.spin * dt + dragVel * dt;
    ringClock += cur.ring * dt;
    scanPhase += dt * 1.25 * cur.scan;
    pulseT += dt;
    px += (tpx - px) * k * 0.5; py += (tpy - py) * k * 0.5;
  }

  function loop(now) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    step(dt); draw();
    adapt(dt);
    raf = requestAnimationFrame(loop);
  }

  // Adaptive quality: if frames are consistently slow, draw fewer particles and lower resolution.
  function adapt(dt) {
    frames.push(dt);
    if (frames.length < 90) return;
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    frames = [];
    fpsAvg = 1 / avg;
    if (quality === 'auto' && asm >= 1 && avg > 1 / 38 && downgrades < 3) {
      downgrades++;
      dustDraw = Math.max(200, Math.round(dustDraw * 0.65));
      if (tierIdx > 0) { tierIdx--; resize(); }
    }
    onStats(stats());
  }

  const stats = () => ({
    fps: Math.round(fpsAvg), particles: dustDraw + geo.hubCount, connections: geo.lineCount / 2,
    dpr: +dpr.toFixed(2), tier: TIERS[tierIdx].name, downgrades,
    running: !!raf, reducedMotion: reduceMQ.matches, renderer: 'WebGL',
  });

  const running = () => !destroyed && !lost && visible && onscreen && !userPaused && (!reduceMQ.matches || userPlay);

  function kick() {
    if (running()) { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    onStats(stats());
  }

  // Reduced motion (or paused): jump straight to the target look and draw a single still frame.
  function still() {
    if (running()) return;
    asm = 1; Object.assign(cur, tgt);
    if (state === 'analyzing') scanPhase = 0.35;
    draw();
  }

  /* ---- listeners ---- */
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; kick(); }, { rootMargin: '80px' });
  io.observe(host);
  const onVis = () => { visible = !document.hidden; kick(); };
  document.addEventListener('visibilitychange', onVis);
  const onMotion = () => { kick(); still(); };
  reduceMQ.addEventListener('change', onMotion);

  // Pointer: subtle parallax on desktop; mouse drag spins the sphere. Touch is never captured.
  const onMove = e => {
    if (e.pointerType !== 'mouse') return;
    if (dragging) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      spin += dx * 0.008; dragVel = dx * 0.5; dragTilt = Math.max(-0.5, Math.min(0.5, dragTilt + dy * 0.004));
      if (!raf) draw();
      return;
    }
    tpx = (e.clientX / innerWidth - 0.5) * 0.24; tpy = (e.clientY / innerHeight - 0.5) * 0.14;
  };
  const onDown = e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId);
    host.dataset.dragging = '1';
  };
  const onUp = () => { dragging = false; delete host.dataset.dragging; };
  if (finePointer) {
    addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
  }

  const onLost = e => { e.preventDefault(); lost = true; kick(); host.dataset.fallback = 'lost'; };
  const onRestored = () => {
    lost = false; enabled = new Set();
    try { init(); delete host.dataset.fallback; resize(); kick(); still(); }
    catch (e) { host.dataset.fallback = 'shader'; }
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  resize();
  if (reduceMQ.matches && !userPlay) asm = 1;
  kick(); still();

  /* ---- public API ---- */
  Object.assign(api, {
    setState(s) {
      if (!STATES.includes(s) || s === state) return;
      state = s; Object.assign(tgt, PRESET[s]);
      if (s === 'complete') pulseT = 0;
      if (s === 'analyzing' && !running()) scanPhase = 0.35;
      host.style.setProperty('--nc-glow', PRESET[s].glow);
      still();
    },
    setQuality(q) {
      quality = q; const t = pickTier(q);
      if (t !== tierIdx) {
        tierIdx = t; downgrades = 0;
        for (const b of Object.values(buf)) gl.deleteBuffer(b);
        geo = buildGeometry(TIERS[tierIdx]);
        buf = { dust: buffer(gl, geo.dustArr), hubs: buffer(gl, geo.hubArr), lines: buffer(gl, geo.lineArr), ring: buffer(gl, geo.ring) };
        dustDraw = geo.dustCount; resize();
      }
      onStats(stats());
    },
    pause() { userPaused = true; userPlay = false; kick(); },
    resume() { userPaused = false; userPlay = true; kick(); },
    get paused() { return !running(); },
    stats,
    destroy() {
      destroyed = true; kick();
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      reduceMQ.removeEventListener('change', onMotion);
      removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (!gl.isContextLost()) {
        for (const b of Object.values(buf)) gl.deleteBuffer(b);
        gl.deleteBuffer(spriteBuf);
        for (const p of Object.values(P)) gl.deleteProgram(p.p);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
      canvas.remove();
      delete host.dataset.ready;
    },
  });
  host.style.setProperty('--nc-glow', PRESET[state].glow);
  return api;
}

/* ---------------- custom element wrapper ---------------- */
export class NeuralCoreElement extends HTMLElement {
  static observedAttributes = ['state', 'quality'];
  connectedCallback() {
    if (this.core) return;
    this.core = createNeuralCore(this, {
      state: this.getAttribute('state') || 'idle',
      quality: this.getAttribute('quality') || 'auto',
      onStats: s => this.dispatchEvent(new CustomEvent('neuralcore:stats', { detail: s })),
    });
  }
  disconnectedCallback() { this.core?.destroy(); this.core = null; }
  attributeChangedCallback(name, _old, val) {
    if (!this.core) return;
    if (name === 'state') this.core.setState(val);
    if (name === 'quality') this.core.setQuality(val);
  }
  get state() { return this.getAttribute('state'); }
  set state(v) { this.setAttribute('state', v); }
}

if (!customElements.get('metivryx-neural-core')) customElements.define('metivryx-neural-core', NeuralCoreElement);
