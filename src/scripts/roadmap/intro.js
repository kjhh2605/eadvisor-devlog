// 인트로. 입자가 한 번도 흩어지지 않고 끝까지 이어진다.
//   ① 모임 — 입자가 쉬지 않고 멀리서 날아와 문구 둘레의 고리에 쌓인다. 문구는 바뀌어도 입자는 그대로 남고, 뒤로 갈수록 많이 몰려 고리가 두꺼워진다.
//      자리의 수식은 FE features/simulation/engine/swarm.ts의 swarmPoint(타원 고리 · 천천히 도는 움직임)를 옮긴 것이다.
//   ② 빨려 듦 — 마지막 문구가 빠지면 고리가 가운데로 뭉치고, 뭉치가 한 줄기로 풀려 아래로 휘어 돌며 「시작」으로 빨려 들어간다.
//   ③ 그려짐 — 삼킨 입자가 「시작」에서 오른쪽으로 뿜어져 나와, 선 끝(전선)이 지나가는 차례대로 선 위 제자리에 내려앉는다.
//      내려앉는 움직임은 FE domain/roadmap/scene의 인트로 입자(particle.vert · introParticleLayer: 빠르게 떠나 부드럽게 착지, 가는 길은 살짝 휜다)와 같다.
//      그래프가 드러나는 순서는 FE features/roadmap/introReveal.ts와 같다: 선 · 눈금은 왼쪽부터 전선을 따라, 점 · 이름표 · 깃발 · 눈금 글자는 전선이 지나면 떠오르고,
//      분야 이름(목표 자리)은 전선이 끝난 뒤 위에서부터 차례로, 「최근」 표시는 다 그려진 뒤에 나타난다.
// 입자 모양도 FE와 같다(particle.frag: 가운데 진하고 가장자리가 부드러운 원, 같은 겹침). 그래서 캔버스 2D가 아니라 WebGL로 그린다.
// 입자 하나의 자리와 진하기는 시각의 함수라서, 어느 시각이든 그 장면을 그대로 다시 그릴 수 있다(?t=).
import { INTRO as C } from './config.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeIO = (t) => t * t * (3 - 2 * t);
const hex3 = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** 입자마다 같은 자리가 나오게 하는 난수(FE swarm.ts의 sin 해시 그대로) */
const rand = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
/** 씨앗에서 늘 같은 난수 줄을 만든다(다시 열어도 같은 장면) */
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ── 입자 층(WebGL). FE features/simulation/engine/PointLayer.ts와 같은 방식: 자리 · 크기 · 색은 JS가 매 프레임 넘긴다 ── */
const VERT = `#version 300 es
in vec2 aPos; in float aSize; in vec4 aCol;
uniform vec2 uRes;
out float vAlpha; out vec3 vColor;
void main() { vAlpha = aCol.a; vColor = aCol.rgb; gl_PointSize = aSize; vec2 c = aPos / uRes * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
in float vAlpha; in vec3 vColor;
out vec4 outColor;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.55, 1.0, d)) * vAlpha; if (a < 0.002) discard; outColor = vec4(vColor * a, a); }`;
function createPoints(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const STRIDE = 7, buf = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  [['aPos', 2, 0], ['aSize', 1, 2], ['aCol', 4, 3]].forEach(([name, n, off]) => { const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4); });
  gl.bindVertexArray(null);
  const uRes = gl.getUniformLocation(prog, 'uRes');
  let data = new Float32Array(STRIDE * 16384), n = 0, dpr = 1;
  return {
    resize(w, h, ratio) { dpr = ratio; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); },
    begin() { n = 0; },
    /** x · y · size는 화면 px, rgb는 0~1, a는 진하기 */
    add(x, y, size, rgb, a) {
      if (a <= 0.002) return;
      if ((n + 1) * STRIDE > data.length) { const bigger = new Float32Array(data.length * 2); bigger.set(data); data = bigger; }
      const i = n++ * STRIDE; data[i] = x * dpr; data[i + 1] = y * dpr; data[i + 2] = size * dpr; data[i + 3] = rgb[0]; data[i + 4] = rgb[1]; data[i + 5] = rgb[2]; data[i + 6] = a;
    },
    flush() {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!n) return;
      gl.useProgram(prog); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * STRIDE), gl.STREAM_DRAW);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // FE 인트로와 같은 겹침
      gl.drawArrays(gl.POINTS, 0, n); gl.bindVertexArray(null);
    },
  };
}

/**
 * 인트로는 화면 전체를 덮는 층(#intro, position: fixed)에 그린다. 그래프는 무대 좌표로 그려져 화면 폭에 맞게 줄어 있으므로, 그 순간 화면에서의 자리와 배율을 재서 맞춘다.
 * @param d 그래프 쪽에서 넘겨받는 것:
 *   svg(그래프를 그린 무대) · fx(캔버스) · itx(문구) · veil
 *   linesG(선을 담은 묶음) · clipRect(선 · 눈금을 전선까지만 보이게 자르는 네모) · startEl(「시작」)
 *   lines(문구), geom() = { W, x0, startY, goalX }(무대 좌표), slow() = 느리게 보기 배율
 *   before() = 그리기 직전에 부른다(자리를 다시 잡는다) · onEnd()
 *   무대 안의 요소는 표시를 보고 드러낸다: data-ix="무대 x"(전선이 지나면) · data-ig="순번"(목표: 전선이 끝난 뒤 차례로) · .intro-after(다 그려진 뒤)
 */
export function createIntro(d) {
  const points = createPoints(d.fx);
  const st = { on: false, raf: 0, t0: 0, frozen: null, P: null };
  const S = C.swarm, U = C.suck, B = C.build, LT = C.light, RV = C.reveal;
  const SW = S.colors.map(hex3), FAR = hex3(B.colorFar), LINE0 = hex3(B.colorStart), LINE1 = hex3(B.colorEnd);
  const FLY = SW.map((c) => mix3(c, FAR, B.hoverTint)); // 날아가는 동안의 색(먼 곳 색이 조금 섞인다)

  /** 고리 위의 자리(FE swarmPoint의 타원 고리). 날아와 자리 잡고, 천천히 돌고, 문구가 다 빠지면(tC) 가운데로 뭉친다 */
  function ringPoint(P, q, t, out) {
    const g = 1 - (1 - clamp((t - q.in) / q.gt)) ** 3; // 날아듦(빠르게 와서 부드럽게 멈춘다)
    const ang = q.a0 + S.orbit * (t - q.in) * q.dir, far = q.far * (1 - g);
    const scale = 1 - S.shrink * clamp(t / P.tC); // 고리 전체가 꾸준히 조여든다
    let x = P.cx + Math.cos(ang) * ((P.rx + q.sp) * scale + far), y = P.cy + Math.sin(ang) * ((P.ry + q.sp * 0.6) * scale + far * 0.7);
    const c = clamp((t - P.tC - q.s3 * 0.1) / C.clump.time);
    if (c > 0) { const e = easeIO(c); x = lerp(x, q.gx, e); y = lerp(y, q.gy, e); }
    out.x = x; out.y = y; out.a = g * q.a; out.s = q.z;
    return out;
  }

  function prepare() {
    const G = d.geom(), W = window.innerWidth, H = window.innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    points.resize(W, H, dpr);
    const wr = d.svg.getBoundingClientRect(), ox = wr.left, oy = wr.top, z = wr.width / G.W; // 무대 좌표 → 화면 좌표: (ox + x × z, oy + y × z)
    const k = clamp(Math.min(W / 1200, H / 720), 0.5, 1.35), ks = clamp(k, 0.85, 1.2), narrow = W < 560; // 1200×720 무대 대비 배율(거리용 · 크기용)
    const rnd = rng('intro'), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, tmp = {};

    // 문구: 가장 긴 문구가 들어가도록 고리의 크기를 잡는다
    let maxW = 0; for (const text of d.lines) { d.itx.textContent = text; maxW = Math.max(maxW, d.itx.getBoundingClientRect().width); }
    d.itx.textContent = ''; d.itx.dataset.k = '';
    const K = d.lines.length, at = []; for (let i = 0; i < K; i++) at[i] = C.first + i * C.hold;
    const tC = at[K - 1] + C.lastHold; // 마지막 문구가 빠지고 입자가 가운데로 뭉치기 시작하는 시각
    const P = { W, H, ox, oy, z, k, ks, K, at, tC, cx: W / 2, cy: H * 0.46 };
    P.rx = clamp(maxW / 2 + 72 * k, S.rx * k * 0.55, Math.max(120, Math.min(S.rx * k * 1.2, W / 2 - 14))); P.ry = S.ry * clamp(k, 0.7, 1.2);
    // 「시작」: 입자가 빨려 들고 다시 뿜어져 나오는 자리(선이 뻗어 나오는 점)
    const sx = ox + G.x0 * z;
    P.root = { x: sx, y: oy + G.startY * z }; P.noz = P.root;
    d.veil.style.setProperty('--mx', P.root.x.toFixed(0) + 'px'); d.veil.style.setProperty('--my', P.root.y.toFixed(0) + 'px');
    P.soft = LT.soft * W; d.veil.style.setProperty('--soft', P.soft.toFixed(0) + 'px');

    // 선 위의 도착 자리: 화면에 보이는 선을 3px마다 훑어 모은다(길이에 비례해 고르게 뽑힌다)
    const tx = [], ty = [], nx = [], ny = [];
    const step = 3 / z;
    for (const path of d.linesG.querySelectorAll('path')) {
      const len = path.getTotalLength(); let prev = path.getPointAtLength(0);
      for (let s = step; s <= len; s += step) {
        const p = path.getPointAtLength(s), x = ox + p.x * z, y = oy + p.y * z; if (x > W + 50) break;
        if (y > -20 && y < H + 20) { const dx = p.x - prev.x, dy = p.y - prev.y, L = Math.hypot(dx, dy) || 1; tx.push(x); ty.push(y); nx.push(-dy / L); ny.push(dx / L); }
        prev = p;
      }
    }
    // 전선: 「시작」의 오른쪽 끝에서 화면 오른쪽 끝까지 inOutSine으로 간다(FE sweep). X0 · X1 = 전선이 출발하고 닿는 x(화면 좌표)
    const X0 = sx - 4, X1 = Math.max(X0 + 100, ox + G.goalX * z + 12);
    const tS = tC + B.delay;
    P.X0 = X0; P.tS = tS;
    P.frontAt = (t) => X0 + (X1 - X0) * (0.5 - 0.5 * Math.cos(Math.PI * clamp((t - tS) / B.sweep)));
    const timeAt = (x) => tS + (B.sweep * Math.acos(1 - 2 * clamp((x - X0) / (X1 - X0)))) / Math.PI; // 전선이 그 x를 지나는 시각
    // 드러낼 요소와 그 시각(서비스 introReveal과 같은 규칙)
    P.byX = [...d.svg.querySelectorAll('[data-ix]')].map((el) => ({ el, at: el === d.startEl ? tC + C.root.in : timeAt(ox + +el.dataset.ix * z) + RV.delay, dur: el === d.startEl ? 0.3 : RV.fade }));
    P.goals = [...d.svg.querySelectorAll('[data-ig]')].map((el) => ({ el, at: tS + B.sweep + RV.goalDelay + +el.dataset.ig * RV.goalStagger, dur: RV.goalFade }));

    // 물줄기가 지나는 길(모든 입자가 함께 쓴다): 가운데에서 아래로 처졌다가 「시작」의 오른쪽 아래로 휘어 들어간다.
    // 「시작」이 가운데보다 아래에 있으면(그래프가 머리 아래에 놓인다) 그만큼은 이미 내려가는 길이므로 처지는 양을 줄인다
    const D = Math.max(80, P.cx - P.root.x), down = Math.max(0, P.root.y - P.cy), dip = Math.max(0, Math.min(U.dip * D, H * 0.26) - down * 0.7);
    const c1 = { x: P.cx - D * 0.12, y: P.cy + dip + down * 0.55 }, c2 = { x: P.root.x + D * 0.42, y: P.root.y + dip * 1.15 + Math.min(36, down * 0.1) };

    const N = narrow ? S.countNarrow : S.count, tIn = tC - 0.25, parts = [];
    let ab0 = Infinity, dep1 = -Infinity;
    for (let i = 0; i < N; i++) {
      const u = i / N, band = S.band * k * (0.8 + S.bandGrow * u);
      const q = { ci: i % 3, s0: rnd(), s1: rnd(), s2: rnd(), s3: rnd() };
      // ① 모임: 뒤 순번일수록 늦게 날아온다. 날아드는 양은 갈수록 늘어난다(rate)
      q.in = -S.lead + (tIn + S.lead) * u ** (1 / S.rate); q.gt = S.gather * (0.8 + 0.5 * rnd());
      q.a0 = rnd() * 6.2832; q.dir = rnd() > 0.5 ? 1 : -1; q.sp = (rnd() * 1.5 - 0.5) * band; q.far = S.from * k * (0.5 + rnd()); // 문구를 가리지 않게 고리의 바깥쪽으로 더 퍼진다
      q.a = S.opacity * (0.35 + 0.65 * rnd()); q.z = S.size * ks * (0.7 + rnd() * 0.8);
      q.gx = P.cx + gauss() * C.clump.radius * k; q.gy = P.cy + gauss() * C.clump.radius * k * 0.8; // 뭉치 안의 자리
      // ③에서 맡을 자리를 먼저 뽑는다: 왼쪽 선으로 갈 입자부터 뭉치를 떠난다
      let xf = rnd();
      if (tx.length) {
        const j = Math.floor(rnd() * tx.length), off = (rnd() * 2 - 1) * B.lineJitter; q.tx = tx[j] + nx[j] * off; q.ty = ty[j] + ny[j] * off;
        xf = clamp((q.tx - X0) / (X1 - X0));
      } else q.none = true; // 그릴 선이 없으면 「시작」에 빨려 든 채로 끝난다
      // ② 빨려 듦: 떠나는 순간의 자리에서 물줄기의 길을 따라 「시작」까지. 길은 입자마다 조금씩 달라 물줄기에 굵기가 생긴다
      q.leave = tC + U.at + xf * U.spread + rnd() * 0.08; q.st = U.time * (0.85 + 0.3 * rnd()); q.ab = q.leave + q.st;
      ringPoint(P, q, q.leave, tmp); q.lx = tmp.x; q.ly = tmp.y; q.la = tmp.a; q.lz = tmp.s;
      const wob = U.width * k; q.p1x = c1.x + gauss() * wob * 1.6; q.p1y = c1.y + gauss() * wob * 1.6; q.p2x = c2.x + gauss() * wob; q.p2y = c2.y + gauss() * wob;
      if (!q.none) {
        // ③ 그려짐: 「시작」에서 뿜어져 나와, 전선이 제자리를 지나는 때에 맞춰 내려앉는다(FE와 같이 제자리의 오른쪽으로 휘어 들어온다)
        q.arrive = timeAt(q.tx) + (rnd() * 2 - 1) * B.jitter;
        const T = B.travel * (0.55 + 0.75 * xf) * (1 + (rnd() * 2 - 1) * B.travelVar);
        q.dep = Math.max(q.arrive - T, q.ab + 0.02); q.arrive = Math.max(q.arrive, q.dep + 0.14); q.T = q.arrive - q.dep;
        q.nx = P.noz.x + (rnd() * 2 - 1) * 2; q.ny = P.noz.y + gauss() * 5;
        q.kx = q.tx + B.fromRight * k * (0.35 + rnd() * 0.95); q.ky = q.ty + gauss() * B.spread * k;
        q.big = (B.size + q.s2 * B.sizeVar) * ks; q.line = mix3(LINE0, LINE1, xf);
        dep1 = Math.max(dep1, q.dep);
      }
      ab0 = Math.min(ab0, q.ab);
      parts.push(q);
    }
    P.parts = parts; P.ab0 = ab0; P.dep1 = dep1 > 0 ? dep1 : ab0 + U.spread + U.time; // 「시작」이 입자를 삼키기 시작하는 때 · 다 뱉는 때
    P.tEnd = Math.max(tS + B.sweep + B.linger, ...P.goals.map((g) => g.at + g.dur * 0.6)) + C.out;
    st.P = P;
  }

  /** 요소 하나를 u(0 ~ 1)만큼 드러낸다: 옅은 데서 진해지며 아래에서 조금 떠오른다 */
  function show(el, u) {
    const a = 1 - (1 - clamp(u)) ** 3;
    el.style.opacity = a >= 1 ? '' : a.toFixed(3);
    el.style.transform = a >= 1 ? '' : `translateY(${((1 - a) * RV.rise).toFixed(2)}px)`;
    el.style.pointerEvents = a >= 1 ? '' : 'none';
  }
  /** 목표가 나타나는 순간: 목표 점의 울림(CSS의 goal-echo · goal-halo-out)을 처음부터 다시 튼다 */
  function echo(g, on) {
    if (!on) { g.shown = false; return; }
    if (g.shown) return;
    g.shown = true;
    g.el.getAnimations?.({ subtree: true }).forEach((an) => { an.cancel(); an.play(); });
  }
  /** 전선(front = 무대 좌표의 x)이 지나간 데까지 선 · 눈금을 보이고, 나머지는 시각 t에 맞춰 드러낸다. front가 Infinity면 모두 보인다 */
  function reveal(front, t) {
    const P = st.P, all = front === Infinity;
    d.clipRect.setAttribute('width', all ? 1e5 : Math.max(0, front).toFixed(1));
    for (const el of d.svg.querySelectorAll('.intro-after')) el.style.opacity = all ? '' : 0;
    if (!P || all) { for (const el of d.svg.querySelectorAll('[data-ix], [data-ig]')) show(el, all ? 1 : 0); if (all && P) for (const g of P.goals) echo(g, true); return; }
    for (const it of P.byX) show(it.el, (t - it.at) / it.dur);
    for (const g of P.goals) { const u = (t - g.at) / g.dur; g.el.style.display = u <= 0 ? 'none' : ''; show(g.el, u); echo(g, u > 0); }
  }

  const dot = {};
  function frameAt(t) {
    const P = st.P, { K, at, tC } = P;
    const front = P.frontAt(t);
    // 바탕: 「시작」 둘레부터 밝아지고, 선 끝보다 조금 앞서 오른쪽으로 번진다(연한 파랑 덮개가 걷힌다)
    let lit = lerp(-P.soft - 40, LT.core * P.k, easeIO(clamp((t - tC - LT.delay) / LT.open)));
    if (t > P.tS) lit = Math.max(lit, (front - P.X0) * LT.grow + LT.core * P.k);
    d.veil.style.setProperty('--in', lit.toFixed(0) + 'px'); d.veil.style.opacity = 1 - ss(P.tEnd - C.out, P.tEnd, t);
    // 「시작」: 입자를 삼키고 뱉는 동안 둘레로 파동이 퍼진다
    const busy = ss(P.ab0 - 0.05, P.ab0 + 0.2, t) * (1 - ss(P.dep1 - 0.25, P.dep1 + 0.1, t));
    d.startEl.classList.toggle('busy', busy > 0.05);
    // 문구: 아래에서 올라오고(흐림 → 또렷) 위로 빠진다. FE 진행 문구와 같은 움직임. 문구가 바뀌어도 입자는 그대로 있다
    let k = 0; while (k < K - 1 && t >= at[k + 1] + C.textOut) k++;
    if (d.itx.dataset.k !== String(k)) { d.itx.dataset.k = k; d.itx.textContent = d.lines[k]; }
    const pe = clamp((t - at[k] - (k ? C.textOut : 0)) / C.textIn), e1 = 1 - (1 - pe) ** 3, pl = clamp((t - (k < K - 1 ? at[k + 1] : tC)) / C.textOut), l1 = pl * pl;
    d.itx.style.opacity = e1 * (1 - l1); d.itx.style.transform = `translate(-50%, -50%) translateY(${((1 - e1) * 14 - l1 * 12).toFixed(1)}px)`; d.itx.style.filter = e1 < 0.99 || l1 > 0.01 ? `blur(${((1 - e1) * 4 + l1 * 4).toFixed(1)}px)` : '';

    points.begin();
    for (const q of P.parts) {
      if (t < q.in) continue;
      if (t < q.leave) { ringPoint(P, q, t, dot); points.add(dot.x, dot.y, dot.s, SW[q.ci], dot.a); } // ① 고리 · 뭉치
      else if (t < q.ab) { // ② 물줄기를 타고 「시작」으로: 천천히 떠나 끝에서 빨라지고, 닿으면서 작아진다
        const u = (t - q.leave) / q.st, e = u ** U.pow, v = 1 - e;
        points.add(v * v * v * q.lx + 3 * v * v * e * q.p1x + 3 * v * e * e * q.p2x + e * e * e * P.root.x, v * v * v * q.ly + 3 * v * v * e * q.p1y + 3 * v * e * e * q.p2y + e * e * e * P.root.y,
          q.lz * (1 - 0.45 * e * e), SW[q.ci], q.la * (1 - ss(0.88, 1, u)));
      } else if (q.none || t < q.dep) continue; // 「시작」 안
      else { // ③ 「시작」에서 뿜어져 나와 선 위 제자리로(FE particle.vert: 빠르게 출발해 부드럽게 착지, 가는 길은 살짝 휜다)
        const after = t - q.arrive; if (after > B.linger) continue;
        const p = clamp((t - q.dep) / q.T), e = 1 - (1 - p) ** 3, v = 1 - e, dx = q.tx - q.nx, dy = q.ty - q.ny, L = Math.hypot(dx, dy) || 1;
        const sw = Math.sin(p * Math.PI * (1 + q.s0)) * B.swirl * P.k * (q.s1 * 2 - 1) * (1 - e) * Math.min(1, L / 160);
        points.add(v * v * q.nx + 2 * v * e * q.kx + e * e * q.tx - (dy / L) * sw, v * v * q.ny + 2 * v * e * q.ky + e * e * q.ty + (dx / L) * sw,
          q.big * lerp(0.45, 1, ss(0, 0.2, p)) * lerp(1, 0.65, e), mix3(FLY[q.ci], q.line, e), lerp(B.hoverOpacity, B.opacity, e) * ss(0, 0.05, p) * (1 - ss(0, B.linger, after)));
      }
    }
    points.flush();
    reveal(t >= P.tEnd - C.out ? Infinity : (front - P.ox) / P.z, t);
  }

  function end() {
    if (!st.on) return;
    st.on = false; st.frozen = null; cancelAnimationFrame(st.raf);
    reveal(Infinity, 0); for (const el of d.svg.querySelectorAll('[data-ig]')) el.style.display = '';
    d.svg.classList.remove('pre'); d.itx.textContent = ''; st.P = null;
    d.startEl.classList.remove('busy'); d.veil.style.opacity = '';
    if (points) { points.begin(); points.flush(); }
    d.onEnd();
  }
  /** freeze(초)를 주면 그 시각의 장면에서 멈춘다(확인용) */
  function play(freeze) {
    end();
    if (!points) { d.onEnd(); return; } // WebGL을 쓸 수 없으면 인트로 없이 바로 그래프를 보여 준다
    st.on = true; document.documentElement.classList.add('intro-on'); d.svg.classList.add('pre'); d.itx.dataset.k = ''; d.itx.style.opacity = 0; d.veil.style.setProperty('--in', '-4000px'); d.veil.style.opacity = ''; reveal(-1e6, 0);
    const start = () => {
      if (!st.on) return;
      d.before(); prepare(); reveal(-1e6, 0);
      if (freeze != null) { st.frozen = freeze; frameAt(freeze); return; }
      st.t0 = performance.now();
      const tick = (now) => { if (!st.on) return; const t = (now - st.t0) / 1000 / d.slow(); frameAt(t); if (t < st.P.tEnd) st.raf = requestAnimationFrame(tick); else end(); };
      st.raf = requestAnimationFrame(tick);
    };
    // 문구와 분야 이름의 폭을 재야 하므로 글꼴을 기다린다(너무 오래 걸리면 그냥 시작)
    (document.fonts?.load ? Promise.race([Promise.all([document.fonts.load('800 34px Pretendard'), document.fonts.ready]), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(() => requestAnimationFrame(start), start);
  }
  /** 창 크기가 바뀌면: 멈춘 장면은 다시 그리고, 재생 중이면 끝낸다 */
  function resize() { if (!st.on) return; if (st.frozen != null) { const t = st.frozen; prepare(); frameAt(t); } else end(); }

  return { play, end, resize, isOn: () => st.on, isFrozen: () => st.on && st.frozen != null };
}
