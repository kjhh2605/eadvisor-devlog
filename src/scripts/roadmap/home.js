// 첫 화면: 결정의 흐름(그래프)을 그리고, 그래프 ↔ 카드 보기를 바꾸고, 인트로를 튼다.
// 데이터는 Roadmap.astro가 넣어 둔 JSON(#roadmap-data)에서 읽는다. 카드 보기는 HTML에 이미 있다(Shelf.astro. 스크립트 없이도 읽힌다).
// 그래프는 서비스의 4년 로드맵(FE/src/features/roadmap/components/OverviewGraph.tsx · svg.tsx)과 같은 요소 · 같은 값으로 그린다:
//   「시작」 점과 왼쪽 이름 · 남색에서 파랑으로 가는 선(굵기 1.3) · 글 한 편 = 점(둘레 7, 가운데 3.2)과 이름표 · 갈림길 번호 원과 위의 깃발(세로 점선) ·
//   오른쪽 끝의 목표 점과 분야 이름(가는 글자 + 굵은 글자 + ›) · 아래 눈금 · 「최근」의 세로선과 파동이 퍼지는 파란 원(서비스의 「현재」)
//   확인용 주소 파라미터: ?intro=0(인트로 없이) · ?intro=1(늘 재생) · ?t=3.2(인트로의 그 시각에 멈춤) · ?slow=3(느리게) · ?tip=<글 id>(그 글의 카드를 띄운 채로) · ?view=cards
import { C, STAGE as S } from './config.js';
import { createIntro } from './intro.js';
import { layoutStage } from './layout.js';
import { est } from './text.js';

const DATA = JSON.parse(document.getElementById('roadmap-data').textContent);
const BASE = DATA.base; // '/'로 끝난다
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ymd = (d) => d.replaceAll('-', '.');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const QS = new URLSearchParams(location.search);
const slow = Math.max(1, +QS.get('slow') || 1);
const html = document.documentElement;

/* ── 데이터 준비 ── */
const BR = DATA.branches.map((b) => ({ ...b }));
const POSTS = DATA.posts.map((p) => ({ ...p }));
const Bof = (id) => BR.find((b) => b.id === id), Pof = (id) => POSTS.find((p) => p.id === id);
POSTS.forEach((p) => { p.b = Bof(p.br); p.url = `${BASE}posts/${encodeURI(p.id)}/`; });
let rowN = 0;
BR.forEach((b) => { b.posts = POSTS.filter((p) => p.br === b.id); b.fromPost = b.parent && b.from ? Pof(b.from) : null; b.live = !b.parent || (b.posts.length > 0 && !!b.fromPost); b.row = b.live ? rowN++ : -1; });
const LIVE = BR.filter((b) => b.live); // 그릴 줄: 분야 전부 + 글이 있는 갈라진 주제
const catOf = (b) => (b.parent ? Bof(b.parent) : b);
const shown = POSTS.filter((p) => p.b.live);

/* ── 그래프 그리기(한 번. 무대 좌표로 그리므로 창 크기가 바뀌어도 다시 그리지 않는다) ── */
const graph = $('graph'), scroller = $('gScroll'), svg = $('gSvg'), tip = $('gTip');
const L = layoutStage({ live: LIVE, posts: shown, start: DATA.start.date, S });
const tx = (x, y, text, size, weight, fill, anchor = 'start', more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${more}>${esc(text)}</text>`;
function draw() {
  const R = L.ruler, o = [];
  svg.setAttribute('viewBox', `0 0 ${L.W} ${L.H}`);
  svg.style.minWidth = Math.round(L.W * 0.8) + 'px'; // 좁은 화면에서는 글자가 읽히는 크기까지만 줄이고 옆으로 넘겨 본다
  o.push(`<defs>
    <linearGradient id="g-line" gradientUnits="userSpaceOnUse" x1="${L.x0}" y1="0" x2="${L.goalX}" y2="0">
      <stop offset="0" stop-color="${C.navy}" stop-opacity=".3" /><stop offset=".25" stop-color="${C.navy}" stop-opacity=".75" /><stop offset=".5" stop-color="${C.lineMid}" /><stop offset="1" stop-color="${C.blue}" />
    </linearGradient>
    <clipPath id="g-wipe"><rect id="gWipe" x="0" y="0" width="100000" height="${L.H}" /></clipPath>
  </defs>`);
  // 깃발: 갈림길의 세로 점선과 그 위의 이름
  for (const f of L.flags) o.push(`<g data-ix="${f.x}"><line x1="${f.x}" y1="${f.y1}" x2="${f.x}" y2="${f.y2}" stroke="${C.flag}" stroke-dasharray="2 4" stroke-linecap="round" />${tx(f.x, f.titleY, f.title, 13, 700, C.ink, f.anchor)}${tx(f.x, f.titleY + S.flag.subDy, f.sub, 13, 400, C.sub, f.anchor)}</g>`);
  // 최근: 세로선과 글자(원은 맨 위에 따로 얹는다)
  if (L.now) o.push(`<g class="intro-after"><line x1="${L.now.x}" y1="${L.now.y}" x2="${L.now.x}" y2="${R.y}" stroke="${C.nowLine}" />${tx(L.now.x, L.now.labelY, '최근', 13, 700, C.navy, 'middle')}</g>`);
  // 선: 모든 줄이 같은 그라데이션 선
  o.push(`<g id="gLines" clip-path="url(#g-wipe)">${L.lanes.map((ln) => `<path d="${ln.d}" fill="none" stroke="url(#g-line)" stroke-width="1.3" stroke-linecap="round" />`).join('')}</g>`);
  // 시작
  o.push(`<g id="gStart" data-ix="${L.x0}"><circle class="startRipple" cx="${L.x0}" cy="${L.startY}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" /><circle class="startRipple r2" cx="${L.x0}" cy="${L.startY}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" />
    <circle cx="${L.x0}" cy="${L.startY}" r="3.5" fill="${C.navy}" />${tx(L.x0 - 12, L.startY + 4.5, DATA.start.label, 13, 600, C.sub, 'end')}${tx(L.x0 - 12, L.startY + 21, ymd(DATA.start.date).slice(5), 12, 500, C.rulerSub, 'end')}</g>`);
  // 아래 눈금: 가로선과 눈금 → 주(위) · 달(아래)
  o.push(`<g clip-path="url(#g-wipe)"><line x1="${R.xa}" y1="${R.y}" x2="${R.xb}" y2="${R.y}" stroke="${C.rulerLine}" />${R.ticks.map((k) => `<line x1="${k.x}" y1="${R.y - k.len}" x2="${k.x}" y2="${R.y}" stroke="${C.rulerLine}" stroke-width="1.2" />`).join('')}</g>`);
  const rulerText = (l, y, fill) => `<g data-ix="${l.x}">${l.now ? `<circle cx="${l.x - est(l.label, 12) / 2 - 7}" cy="${y - 4.2}" r="2.5" fill="${C.blue}" />` : ''}${tx(l.x, y, l.label, 12, l.now ? 700 : 500, l.now ? C.navy : fill, 'middle')}</g>`;
  for (const l of R.weekLabels) o.push(rulerText(l, R.y + S.ruler.weekDy, C.rulerSub));
  for (const l of R.monthLabels) o.push(rulerText(l, R.y + S.ruler.monthDy, C.rulerInk));
  // 글: 점(갈림길이면 번호 원)과 이름표. 올리면 파동이 퍼지고 카드가 뜬다. 누르면 글로 간다
  for (const p of shown) {
    const n = L.nodes[p.id], lb = n.label, cat = catOf(p.b);
    o.push(`<a class="btn kpi" href="${p.url}" data-p="${esc(p.id)}" data-ix="${n.x}" aria-label="${ymd(p.date)} ${esc(cat.name)}${p.b.parent ? ' · ' + esc(p.b.name) : ''} · ${esc(p.title)}">
      <circle class="kpiRipple" cx="${n.x}" cy="${n.y}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" /><circle class="kpiRipple r2" cx="${n.x}" cy="${n.y}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" />
      ${n.no ? `<circle cx="${n.x}" cy="${n.y}" r="10" fill="${C.white}" stroke="${C.navy}" stroke-width="1.6" />${tx(n.x, n.y + 4.2, n.no, 12, 800, C.navy, 'middle')}` : `<circle cx="${n.x}" cy="${n.y}" r="7" fill="${C.nodeHalo}" /><circle cx="${n.x}" cy="${n.y}" r="3.2" fill="${C.nodeDot}" />`}
      <circle cx="${n.x}" cy="${n.y}" r="13" fill="transparent" />
      ${lb ? `<rect class="ring" x="${n.x - lb.w / 2 - 8}" y="${lb.y - 16}" width="${lb.w + 16}" height="23" rx="6" fill="transparent" />${tx(n.x, lb.y, lb.text, 13, 600, C.ink, 'middle', ' class="kpiLabel"')}` : `<circle class="ring" cx="${n.x}" cy="${n.y}" r="13" fill="transparent" />`}
    </a>`);
  }
  // 목표 자리: 줄의 끝에 파란 점과 분야 이름. 누르면 그 분야의 결정을 카드로 본다
  L.lanes.forEach((ln, i) => {
    const x = ln.endX, y = ln.y, cat = catOf(ln.b);
    o.push(`<a class="btn goal" href="#b-${cat.id}" data-b="${cat.id}" data-ig="${i}" aria-label="${esc(cat.name)} 분야의 결정을 카드로 보기">
      <rect class="ring" x="${x - 20}" y="${y - 24}" width="${ln.nameW + 17 + 48}" height="40" rx="14" fill="transparent" />
      <circle class="goalRipple" cx="${x}" cy="${y}" r="13" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.2" /><circle class="goalRipple r2" cx="${x}" cy="${y}" r="13" fill="none" stroke="${C.blue}" stroke-width="1" />
      <circle class="goalHalo" cx="${x}" cy="${y}" r="13" fill="${C.goalHalo}" /><circle cx="${x}" cy="${y}" r="6" fill="${C.blue}" />
      <text x="${x + 20}" y="${y + 6}" font-size="17" letter-spacing="-0.3" xml:space="preserve"><tspan class="goalLight" font-weight="300" fill="${C.heading1}">${esc(ln.head)}</tspan><tspan font-weight="700" fill="${C.ink}">${esc(ln.tail)}</tspan><tspan class="chev" font-weight="500" fill="${C.light}">  ›</tspan></text>
    </a>`);
  });
  // 최근의 원은 다른 것보다 위에 마지막에 얹는다
  if (L.now) o.push(`<g class="intro-after nowDot"><circle class="ripple" cx="${L.now.x}" cy="${L.now.y}" r="9" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" /><circle class="ripple r2" cx="${L.now.x}" cy="${L.now.y}" r="9" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" /><circle class="nowHalo" cx="${L.now.x}" cy="${L.now.y}" r="9" fill="${C.nowHalo}" /><circle cx="${L.now.x}" cy="${L.now.y}" r="4" fill="${C.blue}" /></g>`);
  svg.innerHTML = o.join('');
}
draw();
const nodeEl = (p) => svg.querySelector(`.kpi[data-p="${CSS.escape(p.id)}"]`);

/* ── 점에 올렸을 때의 카드: 점 옆(오른쪽, 자리가 없으면 왼쪽)에 뜬다. 서비스의 학기별 역량 카드와 같은 자리 · 같은 판 ──
   마우스 · 키보드: 올리거나 초점이 가면 뜨고 누르면 글로 간다. 손가락: 한 번 누르면 카드가 뜨고, 카드나 점을 다시 누르면 글로 간다 */
let active = null, lastPointer = 'mouse', hideT = 0;
function showTip(p) {
  clearTimeout(hideT);
  if (active === p || intro.isOn()) return;
  if (active) nodeEl(active)?.classList.remove('on');
  active = p;
  const n = L.nodes[p.id], cat = catOf(p.b), touch = lastPointer !== 'mouse';
  nodeEl(p)?.classList.add('on');
  tip.innerHTML = `<a class="tcard" href="${p.url}" tabindex="-1"><span class="tag"><b>${esc(cat.name)}</b>${p.b.parent ? ` · ${esc(p.b.name)}` : ''} · ${ymd(p.date)}</span><span class="name">${esc(p.title)}</span><span class="what">${esc(p.concl)}</span><span class="go">글 읽기</span></a>`;
  tip.classList.toggle('touch', touch); tip.hidden = false;
  const z = svg.getBoundingClientRect().width / L.W, gw = graph.clientWidth, gh = graph.clientHeight, w = tip.offsetWidth, h = tip.offsetHeight;
  const px = n.x * z - scroller.scrollLeft, py = n.y * z;
  const right = px + S.tip.gap + w <= gw, left = right ? px + S.tip.gap : Math.max(0, px - S.tip.gap - w);
  tip.style.left = left.toFixed(1) + 'px'; tip.style.top = clamp(py - S.tip.dy, 0, Math.max(0, gh - h)).toFixed(1) + 'px';
  tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = '';
}
function hideTip() { clearTimeout(hideT); if (!active) return; nodeEl(active)?.classList.remove('on'); active = null; tip.hidden = true; }
const hideSoon = () => { clearTimeout(hideT); hideT = setTimeout(hideTip, 120); }; // 점에서 이름표로 옮겨 가는 사이에는 닫지 않는다

/* ── 보기 바꾸기: 그래프 ↔ 카드. 서비스 활동 찾기의 진열대 ↔ 달력과 같은 움직임이다(FE features/activities의 .enter · view-in) ──
   새 보기가 누른 단추 쪽으로 28px 밀려 들어오며 나타난다: 카드(오른쪽 단추)는 왼쪽에서, 그래프(왼쪽 단추)는 오른쪽에서 */
const views = { graph: $('vGraph'), cards: $('vCards') }, segBtns = [...document.querySelectorAll('#viewSeg [data-view]')], leadEl = $('viewLead');
const LEAD = { graph: leadEl?.dataset.graph ?? '', cards: leadEl?.dataset.cards ?? '' };
function setView(v, { animate = true, to = null } = {}) {
  if (!views[v]) return;
  if (html.dataset.view !== v) {
    html.dataset.view = v; hideTip();
    try { sessionStorage.setItem('devlog-view', v); } catch { /* 저장을 막아 둔 환경에서는 다음에 처음 보기로 열린다 */ }
    const el = views[v];
    el.classList.remove('enter');
    if (animate && !reduced) { el.dataset.from = v === 'cards' ? 'left' : 'right'; void el.offsetWidth; el.classList.add('enter'); }
  }
  for (const b of segBtns) b.setAttribute('aria-pressed', b.dataset.view === v);
  if (leadEl) leadEl.textContent = LEAD[v];
  if (to) requestAnimationFrame(() => $(to)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
}

/* ── 인트로 ── */
const intro = createIntro({
  svg, fx: $('fx'), itx: $('itx'), veil: $('veil'), linesG: $('gLines'), clipRect: $('gWipe'), startEl: $('gStart'),
  lines: DATA.intro, geom: () => ({ W: L.W, x0: L.x0, startY: L.startY, goalX: L.goalX }), slow: () => slow,
  before: () => { scroller.scrollLeft = 0; hideTip(); },
  onEnd: () => { html.classList.remove('intro-on'); try { sessionStorage.setItem('devlog-intro', '1'); } catch { /* 저장을 막아 둔 환경에서는 매번 재생된다 */ } },
});

/* ── 조작 ── */
addEventListener('pointerdown', (e) => { lastPointer = e.pointerType; }, true);
const overNode = (e) => { const a = e.target.closest?.('.kpi'); return a ? Pof(a.dataset.p) : null; };
svg.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const p = overNode(e); if (p) showTip(p); });
svg.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && overNode(e)) hideSoon(); });
svg.addEventListener('focusin', (e) => { const p = overNode(e); if (p && e.target.matches?.(':focus-visible')) { lastPointer = 'mouse'; showTip(p); } });
svg.addEventListener('focusout', (e) => { if (overNode(e)) hideSoon(); });
svg.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // 새 탭으로 여는 누름은 링크에 맡긴다
  const goal = e.target.closest('.goal');
  if (goal) { e.preventDefault(); setView('cards', { to: `b-${goal.dataset.b}` }); return; } // 분야 이름: 그 분야의 결정을 카드로
  const p = overNode(e);
  if (p && lastPointer !== 'mouse' && active !== p) { e.preventDefault(); showTip(p); } // 손가락: 한 번 누르면 카드, 다시 누르면 글
});
document.addEventListener('click', (e) => { if (lastPointer !== 'mouse' && active && !e.target.closest?.('.kpi, .tcard')) hideTip(); }); // 손가락: 다른 곳을 누르면 카드를 거둔다
scroller.addEventListener('scroll', hideTip, { passive: true }); // 판이 움직이면 카드가 점에서 떨어지므로 거둔다
$('viewSeg')?.addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });
addEventListener('hashchange', () => { if (/^#b-/.test(location.hash)) setView('cards', { animate: false, to: location.hash.slice(1) }); });
addEventListener('pageshow', (e) => { if (e.persisted) setView(html.dataset.view, { animate: false }); }); // 뒤로 돌아왔을 때 단추를 지금 보기에 맞춘다
// 인트로는 무엇을 하든 바로 끝난다(굴리기 · 누르기 · 키). 멈춘 장면(?t=)은 그대로 둔다
const skip = (e) => { if (!intro.isOn() || intro.isFrozen()) return; if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return; intro.end(); };
for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(type, skip, { passive: true });
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; hideTip(); if (intro.isFrozen()) intro.resize(); else if (intro.isOn()) intro.end(); });

/* ── 시작 ── */
// 처음 보기는 머리의 짧은 스크립트가 화면이 그려지기 전에 정해 둔다(Base.astro): 넓은 화면은 그래프, 좁은 화면은 카드
setView(html.dataset.view === 'cards' ? 'cards' : 'graph', { animate: false });
if (QS.get('tip') && Pof(QS.get('tip'))) requestAnimationFrame(() => showTip(Pof(QS.get('tip')))); // 확인용: 그 글의 카드를 띄운 채로
// 인트로: 탭마다 처음 들어왔을 때 한 번, 그래프 보기일 때만
window.__introReady = true;
if (html.classList.contains('intro-on')) { if (html.dataset.view === 'graph' && shown.length && DATA.intro.length) intro.play(QS.has('t') ? +QS.get('t') : null); else html.classList.remove('intro-on'); }
