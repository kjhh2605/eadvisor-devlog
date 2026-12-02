// 배치: 무대 좌표(폭 1200)에서 그래프의 모든 자리를 계산한다. 그리기는 home.js가 한다.
// 서비스 4년 로드맵과 같은 짜임이다: 왼쪽 「시작」 점에서 선이 굽어 나와 분야마다 한 줄로 달리고, 오른쪽 끝의 파란 점(목표 자리)에 분야 이름이 붙는다.
//   가로는 날짜(하루의 폭이 일정하다) · 아래 눈금은 주(위)와 달(아래) · 글 한 편은 선 위의 점과 이름표
//   한 글에서 주제가 갈라져 나오면 그 글이 갈림길(번호 원)이 되고, 위에 깃발이 선다
import { est, fit, fitTail } from './text.js';

const DAY = 864e5;
const dayNo = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const dateOf = (day) => new Date(day * DAY);
const r1 = (n) => Math.round(n * 10) / 10;

/**
 * @param live   그릴 갈래(위에서 아래로 한 줄씩): { id, name, parent, fromPost, posts, done, row }
 * @param posts  그릴 글(날짜순): { id, date, title, b }
 * @param start  가로축이 시작하는 날(2026-11-03)
 * @param S      config의 STAGE
 */
export function layoutStage({ live, posts, start, S }) {
  const n = live.length, L = S.label;
  const d0 = Math.min(dayNo(start), posts.length ? dayNo(posts[0].date) : Infinity);
  const lastDay = posts.length ? dayNo(posts.at(-1).date) - d0 : 0;
  const weeks = Math.max(S.minWeeks, Math.floor(lastDay / 7) + 1), days = weeks * 7; // 눈금은 주 단위로 끊는다
  const tx0 = S.x0 + S.fan + S.lead; // 첫 날의 x
  const ppd = Math.max(S.minDay, (S.w - S.goalRight - tx0) / days);
  const goalX = r1(tx0 + days * ppd), W = Math.max(S.w, Math.ceil(goalX + S.goalRight));

  // ── 점의 x: 날짜대로 놓되, 같은 줄의 앞 글과 겹치거나 갈라져 나온 굽이에 걸리면 오른쪽으로 민다 ──
  const prevIn = new Map(), memo = new Map();
  for (const b of live) b.posts.forEach((p, i) => prevIn.set(p, b.posts[i - 1]));
  const xOf = (p) => {
    if (memo.has(p)) return memo.get(p);
    let x = tx0 + (dayNo(p.date) - d0) * ppd;
    memo.set(p, x); // from을 서로 물리게 적은 경우에 돌지 않게
    const prev = prevIn.get(p), from = prev ? null : p.b.fromPost;
    if (prev) x = Math.max(x, xOf(prev) + S.minGap);
    else if (from && from !== p) x = Math.max(x, xOf(from) + S.fork + S.afterFork);
    x = r1(x); memo.set(p, x);
    return x;
  };

  // ── 갈림길: 주제가 갈라져 나온 글. 날짜순으로 번호를 매기고 위에 깃발을 세운다 ──
  const forks = live.filter((b) => b.fromPost).sort((a, b) => xOf(a.fromPost) - xOf(b.fromPost) || a.row - b.row);
  const forkNo = new Map(); // 글 → 갈림길 번호(한 글에서 둘이 갈라져도 번호는 하나)
  for (const b of forks) if (!forkNo.has(b.fromPost)) forkNo.set(b.fromPost, forkNo.size + 1);
  const flags = [], taken = [], forkPosts = [...forkNo.keys()];
  for (const [p, no] of forkNo) {
    const x = xOf(p), title = `갈림길 ${no}`, names = forks.filter((b) => b.fromPost === p).map((b) => b.name).join(' · ');
    const sub = `${names} 주제가 갈라져 나왔어요`, w = Math.max(est(title, 13) + 6, est(sub, 13));
    // 글자는 세로 점선의 오른쪽에 붙인다(서비스와 같다). 바로 뒤 깃발이 가까우면 왼쪽에 붙여 자리를 내주고, 어느 쪽도 안 되면 한 줄 내린다
    const next = forkPosts[no], crowded = next && xOf(next) - x < w + 14;
    let spot = null;
    for (let row = 0; !spot; row++) {
      for (const anchor of crowded ? ['end', 'start'] : ['start', 'end']) {
        const a = anchor === 'start' ? x : x - w, b = a + w;
        if (a < 4 || b > W - 4 || taken.some((t) => t.row === row && a < t.b + 14 && b > t.a - 14)) continue;
        spot = { row, anchor, a, b }; break;
      }
    }
    taken.push(spot);
    flags.push({ x, no, title, sub, anchor: spot.anchor, row: spot.row });
  }
  const flagRows = flags.length ? Math.max(...flags.map((f) => f.row)) + 1 : 0;
  // 맨 위: 「최근」 글자와 원 → 깃발(있으면) → 첫 줄
  const top = flagRows ? S.flag.y + S.flag.subDy + (flagRows - 1) * S.flag.rowH + S.flag.gap : S.now.labelY + S.now.dy + 58;
  const rowY = (row) => top + row * S.lane;
  const rulerY = rowY(Math.max(n, 1) - 1) + S.ruler.dy, H = rulerY + S.ruler.bottom;
  const startY = r1(rowY((Math.max(n, 1) - 1) / 2)); // 「시작」은 줄들의 한가운데
  for (const f of flags) { f.titleY = S.flag.y + f.row * S.flag.rowH; f.y1 = f.titleY + 8; f.y2 = rulerY - 20; }

  // ── 점 ──
  const nodes = {};
  for (const p of posts) nodes[p.id] = { x: xOf(p), y: rowY(p.b.row), no: forkNo.get(p) ?? 0, label: null };

  // ── 선: 굽은 구간은 가로 한가운데에 손잡이를 둔 S곡선(서비스 geometry.ts와 같은 곡선) ──
  const lanes = live.map((b) => {
    const y = rowY(b.row), has = b.posts.length > 0;
    // 매듭지은 주제는 마지막 글 바로 뒤에서, 이어지는 것은 오른쪽 끝에서 끝난다. 끝에는 목표 점과 이름이 붙는다
    const endX = b.done && has ? Math.min(goalX, r1(nodes[b.posts.at(-1).id].x + S.goalDone)) : goalX;
    let d, sx;
    if (b.fromPost) {
      const f = nodes[b.fromPost.id], m = r1(f.x + S.fork / 2);
      sx = f.x; d = `M${f.x} ${f.y}C${m} ${f.y} ${m} ${y} ${r1(f.x + S.fork)} ${y}H${endX}`;
    } else {
      const m = S.x0 + S.fan / 2;
      sx = S.x0; d = y === startY ? `M${S.x0} ${y}H${endX}` : `M${S.x0} ${startY}C${m} ${startY} ${m} ${y} ${S.x0 + S.fan} ${y}H${endX}`;
    }
    const [head, tail] = fitTail(b.name, 17, W - endX - 20 - 22);
    return { id: b.id, b, y, d, sx, endX, head, tail, nameW: est(head + tail, 17) };
  });

  // ── 이름표: 위쪽 절반의 줄은 선 위에, 아래쪽 절반은 선 아래에 둔다(서비스와 같은 규칙).
  //    같은 자리의 앞 이름표와 닿으면 둘 다 조금 줄이고, 그래도 모자라면 반대쪽에 두고, 그것도 안 되면 이름표 없이 점만 둔다 ──
  const slots = new Map(); // `${줄}:${위아래}` → 놓인 이름표들
  for (const b of live) {
    const pref = b.row < n / 2 ? -1 : 1;
    b.posts.forEach((p, i) => {
      const nd = nodes[p.id], nat = est(p.title, 13);
      // 갈림길은 아래로 선이 갈라져 나가므로 위에만, 갈라진 주제의 첫 글은 위에서 선이 내려오므로 아래를 먼저 본다
      const sides = nd.no ? [-1] : b.fromPost && i === 0 ? [1, -1] : [pref, -pref];
      for (const side of sides) {
        const key = `${b.row}:${side}`, list = slots.get(key) ?? [];
        let w = Math.min(nat, L.w), ok = true;
        const shrink = [];
        for (const o of list) {
          const dist = Math.abs(o.x - nd.x);
          if (dist >= (o.w + w) / 2 + L.gap) continue;
          const each = dist - L.gap; // 두 이름표가 이 폭을 나눠 쓴다
          if (each < L.min) { ok = false; break; }
          w = Math.min(w, each); shrink.push([o, Math.min(o.w, each)]);
        }
        if (!ok) continue;
        for (const [o, to] of shrink) { o.w = to; o.nd.label.w = to; o.nd.label.text = fit(o.title, 13, to); }
        const y = nd.y + (side < 0 ? (nd.no ? L.forkUp : L.up) : nd.no ? L.forkDown : L.down);
        nd.label = { text: fit(p.title, 13, w), w, y, side };
        list.push({ x: nd.x, w, nd, title: p.title }); slots.set(key, list);
        break;
      }
    });
  }

  // ── 아래 눈금: 주마다 눈금 하나(위에 「N주차」), 달이 바뀌는 자리는 긴 눈금(아래에 달 이름). 서비스의 학기 · 학년 눈금과 같은 모양 ──
  const xDay = (d) => r1(tx0 + d * ppd);
  const nowDay = lastDay, nowWeek = Math.floor(nowDay / 7);
  const ticks = [{ x: S.x0, len: 6 }], weekLabels = [], monthLabels = [];
  for (let k = 0; k <= weeks; k++) ticks.push({ x: xDay(k * 7), len: k === 0 || k === weeks ? 6 : 3 });
  for (let k = 0; k < weeks; k++) weekLabels.push({ x: xDay(k * 7 + 3.5), label: `${k + 1}주차`, now: posts.length > 0 && k === nowWeek });
  for (let d = 0; d < days; ) {
    const at = dateOf(d0 + d), y = at.getUTCFullYear(), m = at.getUTCMonth();
    const next = Math.min(days, Math.round(Date.UTC(y, m + 1, 1) / DAY) - d0); // 다음 달 1일(눈금 끝을 넘지 않게)
    if (d > 0) ticks.push({ x: xDay(d), len: 6 });
    if ((next - d) * ppd >= 30) monthLabels.push({ x: xDay((d + next) / 2), label: `${m + 1}월`, now: posts.length > 0 && nowDay >= d && nowDay < next });
    d = next;
  }

  // ── 최근: 마지막 글의 날짜에 세로선과 파란 원(서비스의 「현재」) ──
  const lastPost = posts.at(-1);
  const now = lastPost ? { x: nodes[lastPost.id].x, labelY: S.now.labelY, y: S.now.labelY + S.now.dy } : null;

  return { W, H, x0: S.x0, startY, tx0, goalX, ppd, top, rulerY, nodes, lanes, flags, ruler: { y: rulerY, xa: S.x0, xb: goalX, ticks, weekLabels, monthLabels }, now };
}
