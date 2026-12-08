// 첫 화면: 결정의 흐름(그래프)을 그리고, 그래프 ↔ 카드 보기를 바꾸고, 인트로를 튼다.
// 데이터는 Roadmap.astro가 넣어 둔 JSON(#roadmap-data)에서 읽는다. 카드 보기는 HTML에 이미 있다(Shelf.astro. 스크립트 없이도 읽힌다).
// 그래프는 서비스의 4년 로드맵(FE/src/features/roadmap/components/OverviewGraph.tsx · svg.tsx)과 같은 요소 · 같은 값으로 그린다:
//   「시작」 점과 왼쪽 이름 · 남색에서 파랑으로 가는 선(굵기 1.3) · 글 한 편 = 점(둘레 7, 가운데 3.2)과 이름표 · 갈림길 번호 원과 위의 깃발(세로 점선) ·
//   오른쪽 끝의 목표 점과 분야 이름(가는 글자 + 굵은 글자 + ›) · 아래 눈금
//   확인용 주소 파라미터: ?intro=0(인트로 없이) · ?intro=1(늘 재생) · ?t=3.2(인트로의 그 시각에 멈춤) · ?slow=3(느리게) · ?tip=<글 id>(그 글의 카드를 띄운 채로) · ?view=cards
import { C, STAGE as S } from './config.js';
import { createIntro } from './intro.js';
import { layoutStage } from './layout.js';

const DATA = JSON.parse(document.getElementById('roadmap-data').textContent);
const BASE = DATA.base; // '/'로 끝난다
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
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
BR.forEach((b) => { b.posts = POSTS.filter((p) => p.br === b.id); b.fromPost = b.parent && b.from ? Pof(b.from) : null; b.live = !b.parent || !b.from || (b.posts.length > 0 && !!b.fromPost); b.row = b.live ? (b.id === 'be' && !b.posts.length ? rowN : rowN++) : -1; });
const LIVE = BR.filter((b) => b.live); // 그릴 줄: 분야와 상설 하위 갈래, 글에서 갈라진 주제
const catOf = (b) => (b.parent ? Bof(b.parent) : b);
const laneColors = {
  plan: { dot: '#3B7BF6', halo: 'rgba(59,123,246,.16)' },
  design: { dot: '#A66AD2', halo: 'rgba(166,106,210,.16)' },
  fe: { dot: '#E88C4A', halo: 'rgba(232,140,74,.16)' },
  be: { dot: '#6685BC', halo: 'rgba(102,133,188,.16)' },
  way: { dot: '#39A992', halo: 'rgba(57,169,146,.18)' },
};
const laneColor = (b) => laneColors[b.parent || b.id] || laneColors.plan;
const shown = POSTS.filter((p) => p.b.live);

/* ── 그래프 그리기(한 번. 무대 좌표로 그리므로 창 크기가 바뀌어도 다시 그리지 않는다) ── */
const graph = $('graph'), scroller = $('gScroll'), svg = $('gSvg'), tip = $('gTip');
const L = layoutStage({ live: LIVE, posts: shown, S });
const tx = (x, y, text, size, weight, fill, anchor = 'start', more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${more}>${esc(text)}</text>`;
function draw() {
  const o = [];
  svg.setAttribute('viewBox', `0 0 ${L.W} ${L.H}`);
  svg.style.width = `${L.W / S.w * 100}%`; // 무대가 길어져도 기존 1200 좌표의 표시 크기를 유지한다
  svg.style.minWidth = Math.round(L.W * 0.8) + 'px'; // 좁은 화면에서는 글자가 읽히는 크기까지만 줄이고 옆으로 넘겨 본다
  o.push(`<defs>
    ${Object.entries(laneColors).map(([id, color]) => `<linearGradient id="g-${id}" gradientUnits="userSpaceOnUse" x1="${L.x0}" y1="0" x2="${L.goalX}" y2="0"><stop offset="0" stop-color="${color.dot}" stop-opacity=".3" /><stop offset="1" stop-color="${color.dot}" /></linearGradient>`).join('')}
    <clipPath id="g-wipe"><rect id="gWipe" x="0" y="0" width="100000" height="${L.H}" /></clipPath>
  </defs>`);
  // 깃발: 갈림길의 세로 점선과 그 위의 이름
  for (const f of L.flags) o.push(`<g data-ix="${f.x}"><line x1="${f.x}" y1="${f.y1}" x2="${f.x}" y2="${f.y2}" stroke="${C.flag}" stroke-dasharray="2 4" stroke-linecap="round" />${tx(f.x, f.titleY, f.title, 13, 700, C.ink, f.anchor)}${tx(f.x, f.titleY + S.flag.subDy, f.sub, 13, 400, C.sub, f.anchor)}</g>`);
  // 선: 분야별 그라데이션
  o.push(`<g id="gLines" clip-path="url(#g-wipe)">${L.lanes.map((ln) => `<path d="${ln.d}" fill="none" stroke="url(#g-${ln.b.parent || ln.b.id})" data-color="${laneColor(ln.b).dot}" stroke-width="1.3" stroke-linecap="round" />`).join('')}</g>`);
  // 시작
  o.push(`<g id="gStart" data-ix="${L.x0}" tabindex="0" role="button" aria-label="공모전 포스터 보기" aria-expanded="false"><circle cx="${L.x0 - 18}" cy="${L.startY}" r="24" fill="transparent" /><circle class="startRipple" cx="${L.x0}" cy="${L.startY}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" /><circle class="startRipple r2" cx="${L.x0}" cy="${L.startY}" r="6" fill="${C.nowRipple}" stroke="${C.blue}" stroke-width="1.4" />
    <circle cx="${L.x0}" cy="${L.startY}" r="6" fill="${C.white}" stroke="#c3f42b" stroke-width="1.8" /><circle cx="${L.x0}" cy="${L.startY}" r="3" fill="#c3f42b" />${DATA.start.label.split('\n').map((line, i) => tx(L.x0 - 12, L.startY + (i - 1) * 22 + 6, line, 17, 700, C.ink, 'end')).join('')}</g>`);
  // 글: 점(갈림길이면 번호 원)과 이름표. 올리면 작은 요약 카드가 뜨고, 누르면 중앙 미리보기 카드가 열린다
  for (const p of shown) {
    const n = L.nodes[p.id], cat = catOf(p.b), color = laneColor(p.b);
    o.push(`<a class="btn kpi" href="${p.url}" data-p="${esc(p.id)}" data-ix="${n.x}" aria-expanded="false" aria-label="${esc(cat.name)}${p.b.parent ? ' · ' + esc(p.b.name) : ''} · ${esc(p.title)}">
      <circle class="kpiRipple" cx="${n.x}" cy="${n.y}" r="6" fill="${color.halo}" stroke="${color.dot}" stroke-width="1.4" /><circle class="kpiRipple r2" cx="${n.x}" cy="${n.y}" r="6" fill="${color.halo}" stroke="${color.dot}" stroke-width="1.4" />
      ${n.no ? `<circle cx="${n.x}" cy="${n.y}" r="10" fill="${C.white}" stroke="${C.navy}" stroke-width="1.6" />${tx(n.x, n.y + 4.2, n.no, 12, 800, C.navy, 'middle')}` : `<circle cx="${n.x}" cy="${n.y}" r="7" fill="${color.halo}" /><circle cx="${n.x}" cy="${n.y}" r="3.2" fill="${color.dot}" />`}
      <circle cx="${n.x}" cy="${n.y}" r="13" fill="transparent" />
      <circle class="ring" cx="${n.x}" cy="${n.y}" r="13" fill="transparent" />
    </a>`);
  }
  // 줄의 끝에 분야 이름과 점을 표시한다.
  L.lanes.forEach((ln, i) => {
    const x = ln.endX, y = ln.y, color = laneColor(ln.b);
    if (ln.junction) {
      o.push(`<g data-ix="${x}"><circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="${color.dot}" stroke-width="1.8" />${tx(x, y - 14, ln.b.name, 17, 300, C.heading1, 'middle')}</g>`);
      return;
    }
    o.push(`<g data-ig="${i}">
      <circle class="goalRipple" cx="${x}" cy="${y}" r="13" fill="none" stroke="${color.dot}" stroke-width="1.2" /><circle class="goalRipple r2" cx="${x}" cy="${y}" r="13" fill="none" stroke="${color.dot}" stroke-width="1" />
      <circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="${color.dot}" stroke-width="1.8" />
      <text x="${x + 20}" y="${y + 6}" font-size="17" letter-spacing="-0.3" xml:space="preserve"><tspan font-weight="300" fill="${C.heading1}">${esc(ln.head)}</tspan><tspan font-weight="300" fill="${C.heading1}">${esc(ln.tail)}</tspan></text>
    </g>`);
  });
  svg.innerHTML = o.join('');
}
draw();
const nodeEl = (p) => svg.querySelector(`.kpi[data-p="${CSS.escape(p.id)}"]`);

/* ── 점에 올렸을 때의 작은 카드: 점 옆(오른쪽, 자리가 없으면 왼쪽)에 뜬다. 서비스의 학기별 역량 카드와 같은 자리 · 같은 판 ── */
let tipPost = null, hideT = 0;
function showTip(p) {
  clearTimeout(hideT);
  if (tipPost === p || modalPost || intro.isOn()) return;
  if (tipPost) nodeEl(tipPost)?.classList.remove('on');
  tipPost = p;
  const n = L.nodes[p.id], cat = catOf(p.b);
  nodeEl(p)?.classList.add('on');
  tip.innerHTML = `<div class="tcard" data-category="${esc(cat.id)}"><span class="tag"><b>${esc(cat.name)}</b>${p.b.parent ? ` · ${esc(p.b.name)}` : ''}</span><span class="name">${esc(p.title)}</span><span class="what">${esc(p.concl)}</span></div>`;
  tip.hidden = false;
  const z = svg.getBoundingClientRect().width / L.W, gw = graph.clientWidth, gh = graph.clientHeight, w = tip.offsetWidth, h = tip.offsetHeight;
  const px = n.x * z - scroller.scrollLeft, py = n.y * z;
  const right = px + S.tip.gap + w <= gw, left = right ? px + S.tip.gap : Math.max(0, px - S.tip.gap - w);
  tip.style.left = left.toFixed(1) + 'px'; tip.style.top = clamp(py - S.tip.dy, 0, Math.max(0, gh - h)).toFixed(1) + 'px';
  tip.style.animation = 'none'; void tip.offsetWidth; tip.style.animation = '';
}
function hideTip() { clearTimeout(hideT); if (!tipPost) return; if (tipPost !== modalPost) nodeEl(tipPost)?.classList.remove('on'); tipPost = null; tip.hidden = true; }
const hideSoon = () => { clearTimeout(hideT); hideT = setTimeout(hideTip, 120); }; // 점에서 이름표로 옮겨 가는 사이에는 닫지 않는다

/* ── 점을 눌렀을 때 화면 중앙에 뜨는 큰 미리보기 카드 + 배경 블러. 카드를 누르면 전체화면으로 확대되며 글 페이지로 이동한다 ── */
const modal = $('gModal'), backdrop = $('gBackdrop'), cardWrap = $('gCardWrap');
const prefetched = new Set();
let modalPost = null, modalOrigin = null, closeT = 0, expanding = false;
function prefetchUrl(url) {
  if (prefetched.has(url)) return;
  prefetched.add(url);
  const link = document.createElement('link');
  link.rel = 'prefetch'; link.href = url;
  document.head.appendChild(link);
}
function openModal(p, { originEl = null, focus = false } = {}) {
  if (intro.isOn() || expanding) return;
  clearTimeout(closeT);
  hideTip();
  if (modalOrigin) { modalOrigin.classList.remove('on'); modalOrigin.setAttribute('aria-expanded', 'false'); }
  modalPost = p;
  modalOrigin = originEl || nodeEl(p);
  modalOrigin?.classList.add('on');
  modalOrigin?.setAttribute('aria-expanded', 'true');
  const cat = catOf(p.b);
  const body = p.preview
    ? `<span class="preview-box"><span class="preview" aria-hidden="true">${p.preview}</span></span>`
    : '';
  cardWrap.innerHTML = `<article class="mcard" data-category="${esc(cat.id)}"><div class="mcard-bg" aria-hidden="true"></div><button type="button" class="mcard-close" aria-label="닫기"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button><div class="mcard-body"><span class="tag"><b>${esc(cat.name)}</b>${p.b.parent ? ` · ${esc(p.b.name)}` : ''}</span><h2 class="name" id="gModalTitle">${esc(p.title)}</h2><span class="decided"><span>결정</span>${esc(p.concl)}</span>${body}<a class="mcard-expand" href="${p.url}"${p.preview ? ' hidden' : ''}>이어보기 <span aria-hidden="true">→</span></a></div></article>`;
  const card = cardWrap.querySelector('.mcard');
  if (modalOrigin && card) {
    const r = modalOrigin.getBoundingClientRect();
    const ox = clamp((r.left + r.width / 2 - innerWidth / 2) * 0.14, -44, 44);
    const oy = clamp((r.top + r.height / 2 - innerHeight / 2) * 0.14, -36, 36);
    card.style.setProperty('--ox', ox.toFixed(1) + 'px');
    card.style.setProperty('--oy', oy.toFixed(1) + 'px');
  }
  html.classList.add('modal-open');
  modal.classList.remove('open', 'closing', 'expanding-fb');
  modal.hidden = false;
  const pv = cardWrap.querySelector('.preview');
  const continueLink = cardWrap.querySelector('.mcard-expand');
  if (pv) {
    const syncFade = () => {
      const top = Math.min(pv.scrollTop, 40);
      const rem = pv.scrollHeight - pv.clientHeight - pv.scrollTop;
      const bot = 40 + Math.min(Math.max(rem, 0), 28);
      continueLink.hidden = rem > 1;
      pv.style.setProperty('--fade-top', top.toFixed(1) + 'px');
      pv.style.setProperty('--fade-bot', bot.toFixed(1) + 'px');
    };
    syncFade();
    pv.addEventListener('scroll', syncFade, { passive: true });
    pv.querySelectorAll('img').forEach((img) => img.addEventListener('load', syncFade, { once: true }));
  }
  void modal.offsetWidth;
  modal.classList.add('open');
  prefetchUrl(p.url);
  if (focus) (continueLink.hidden ? cardWrap.querySelector('.mcard-close') : continueLink)?.focus({ preventScroll: true });
}
function closeModal({ immediate = false, restoreFocus = false } = {}) {
  if (!modalPost && modal.hidden) return;
  if (expanding && !immediate) return;
  clearTimeout(closeT);
  const prevOrigin = modalOrigin;
  expanding = false;
  modalPost = null;
  modalOrigin = null;
  delete html.dataset.vt;
  prevOrigin?.classList.remove('on');
  prevOrigin?.setAttribute('aria-expanded', 'false');
  const finish = () => {
    modal.hidden = true;
    modal.classList.remove('open', 'closing', 'expanding-fb');
    cardWrap.innerHTML = '';
    html.classList.remove('modal-open');
    if (restoreFocus) prevOrigin?.focus({ preventScroll: true });
  };
  if (immediate || reduced) { finish(); return; }
  modal.classList.remove('open');
  modal.classList.add('closing');
  closeT = setTimeout(finish, 230);
}
const supportsCDVT = 'onpagereveal' in window;
function expandToPost(p) {
  if (expanding) return;
  if (reduced) { location.href = p.url; return; }
  expanding = true;
  if (supportsCDVT) {
    try { sessionStorage.setItem('devlog-expand', p.id); } catch { /* 저장이 막힌 환경에서는 기본 전환으로 넘어간다 */ }
    html.dataset.vt = 'expand';
    location.href = p.url;
    return;
  }
  modal.classList.add('expanding-fb');
  setTimeout(() => { location.href = p.url; }, 220);
}

/* ── 보기 바꾸기: 그래프 ↔ 카드. 서비스 활동 찾기의 진열대 ↔ 달력과 같은 움직임이다(FE features/activities의 .enter · view-in) ──
   새 보기가 선택한 단추 쪽에서 28px 밀려 들어온다: 카드는 오른쪽에서, 그래프는 왼쪽에서 */
const views = { graph: $('vGraph'), cards: $('vCards') }, segBtns = [...document.querySelectorAll('#viewSeg [data-view]')];
function setView(v, { animate = true, to = null } = {}) {
  if (!views[v]) return;
  if (html.dataset.view !== v) {
    html.dataset.view = v; hideTip(); hidePoster(); closeModal({ immediate: true });
    try { sessionStorage.setItem('devlog-view', v); } catch { /* 저장을 막아 둔 환경에서는 다음에 처음 보기로 열린다 */ }
    const el = views[v];
    el.classList.remove('enter');
    if (animate && !reduced) { el.dataset.from = v === 'cards' ? 'right' : 'left'; void el.offsetWidth; el.classList.add('enter'); }
  }
  for (const b of segBtns) b.setAttribute('aria-pressed', b.dataset.view === v);
  if (to) requestAnimationFrame(() => $(to)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }));
}

/* ── 인트로 ── */
const intro = createIntro({
  svg, fx: $('fx'), veil: $('veil'), linesG: $('gLines'), clipRect: $('gWipe'), startEl: $('gStart'),
  colors: Object.values(laneColors).map((color) => color.dot),
  geom: () => ({ W: L.W, x0: L.x0, startY: L.startY, goalX: L.goalX }), slow: () => slow,
  before: () => { scroller.scrollLeft = 0; hideTip(); closeModal({ immediate: true }); },
  onEnd: () => { html.classList.remove('intro-on'); try { sessionStorage.setItem('devlog-intro', '1'); } catch { /* 저장을 막아 둔 환경에서는 매번 재생된다 */ } },
});

/* ── 시작점의 공모전 포스터 ── */
const start = $('gStart'), poster = $('startPoster');
function showPoster() {
  if (intro.isOn() || modalPost) return;
  hideTip();
  poster.classList.add('open');
  poster.setAttribute('aria-hidden', 'false');
  start.setAttribute('aria-expanded', 'true');
}
function hidePoster() {
  poster.classList.remove('open');
  poster.setAttribute('aria-hidden', 'true');
  start.setAttribute('aria-expanded', 'false');
}
start.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showPoster(); });
start.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hidePoster(); });
start.addEventListener('focus', () => { if (start.matches(':focus-visible')) showPoster(); });
start.addEventListener('blur', hidePoster);
start.addEventListener('click', () => { if (poster.classList.contains('open')) hidePoster(); else showPoster(); });
start.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (poster.classList.contains('open')) hidePoster(); else showPoster(); } else if (e.key === 'Escape') hidePoster(); });
scroller.addEventListener('scroll', hidePoster, { passive: true });
addEventListener('resize', hidePoster);

/* ── 조작 ── */
const overNode = (e) => { const a = e.target.closest?.('.kpi'); return a ? Pof(a.dataset.p) : null; };
svg.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse' || modalPost) return; const p = overNode(e); if (p) showTip(p); });
svg.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && overNode(e)) hideSoon(); });
svg.addEventListener('focusin', (e) => { if (modalPost) return; const p = overNode(e); if (p && e.target.matches?.(':focus-visible')) showTip(p); });
svg.addEventListener('focusout', (e) => { if (overNode(e)) hideSoon(); });
svg.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // 새 탭으로 여는 누름은 링크에 맡긴다
  const a = e.target.closest?.('.kpi');
  const p = a ? Pof(a.dataset.p) : null;
  if (p) { e.preventDefault(); openModal(p, { originEl: a, focus: e.detail === 0 }); } // 점 누름: 중앙 큰 미리보기 카드
});
backdrop?.addEventListener('click', () => closeModal());
cardWrap?.addEventListener('click', (e) => {
  if (e.target.closest?.('.mcard-close')) { e.preventDefault(); closeModal({ restoreFocus: e.detail === 0 }); return; }
  const link = e.target.closest?.('.mcard-expand');
  if (!link || !modalPost) return;
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  expandToPost(modalPost);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && modalPost) closeModal({ restoreFocus: true }); });
const syncScrollFade = () => {
  graph.classList.toggle('fade-left', scroller.scrollLeft > 1);
  graph.classList.toggle('fade-right', scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth - 1);
};
scroller.addEventListener('scroll', () => { hideTip(); syncScrollFade(); }, { passive: true });
new ResizeObserver(syncScrollFade).observe(scroller);
syncScrollFade(); // 판이 움직이면 작은 카드가 점에서 떨어지므로 거둔다
$('viewSeg')?.addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });
addEventListener('hashchange', () => { if (/^#b-/.test(location.hash)) setView('cards', { animate: false, to: location.hash.slice(1) }); });
addEventListener('pageshow', (e) => { delete html.dataset.vt; if (e.persisted) { closeModal({ immediate: true }); setView(html.dataset.view, { animate: false }); } }); // 뒤로 돌아왔을 때 모달과 보기를 정리한다
// 인트로는 무엇을 하든 바로 끝난다(굴리기 · 누르기 · 키). 멈춘 장면(?t=)은 그대로 둔다
const skip = (e) => { if (!intro.isOn() || intro.isFrozen()) return; if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return; intro.end(); };
for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(type, skip, { passive: true });
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; hideTip(); if (intro.isFrozen()) intro.resize(); else if (intro.isOn()) intro.end(); });

/* ── 시작 ── */
// 처음 보기는 머리의 짧은 스크립트가 화면이 그려지기 전에 정해 둔다(Base.astro): 넓은 화면은 그래프, 좁은 화면은 카드
setView(html.dataset.view === 'cards' ? 'cards' : 'graph', { animate: false });
if (QS.get('tip') && Pof(QS.get('tip'))) requestAnimationFrame(() => showTip(Pof(QS.get('tip')))); // 확인용: 그 글의 작은 카드를 띄운 채로
// 인트로: 탭마다 처음 들어왔을 때 한 번, 그래프 보기일 때만
window.__introReady = true;
if (html.classList.contains('intro-on')) { if (html.dataset.view === 'graph' && shown.length) intro.play(QS.has('t') ? +QS.get('t') : null); else html.classList.remove('intro-on'); }
