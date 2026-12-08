// 배치: 무대 좌표(폭 1200)에서 그래프의 모든 자리를 계산한다. 그리기는 home.js가 한다.
// 서비스 4년 로드맵과 같은 짜임이다: 왼쪽 「시작」 점에서 선이 굽어 나와 분야마다 한 줄로 달리고, 오른쪽 끝의 파란 점(목표 자리)에 분야 이름이 붙는다.
//   글 한 편은 선 위의 점과 이름표이며 각 갈래에서 일정한 간격으로 놓인다
//   한 글에서 주제가 갈라져 나오면 그 글이 갈림길(번호 원)이 되고, 위에 깃발이 선다
import { est, fitTail } from './text.js';

const r1 = (n) => Math.round(n * 10) / 10;

/** 각 갈래의 글을 지정된 순서대로 일정한 간격에 놓는다. */
export function layoutStage({ live, posts, S }) {
  const n = live.length - live.filter((b) => b.id === 'be' && !b.posts.length).length;
  const tx0 = S.x0 + S.fan + S.lead;
  const prevIn = new Map(), memo = new Map(), visiting = new Set();
  for (const b of live) b.posts.forEach((p, i) => prevIn.set(p, b.posts[i - 1]));
  const xOf = (p) => {
    if (memo.has(p)) return memo.get(p);
    if (visiting.has(p)) return tx0;
    visiting.add(p);
    const prev = prevIn.get(p), from = prev ? null : p.b.fromPost;
    let x = prev ? xOf(prev) + S.itemGap : from && from !== p ? xOf(from) + S.fork + S.afterFork : tx0;
    if (!prev && !from && p.b.parent) x = Math.max(x, S.x0 + S.fan + S.fork + S.afterFork);
    visiting.delete(p);
    memo.set(p, r1(x));
    return memo.get(p);
  };
  const ends = new Map(live.map((b) => [b.id, b.posts.length ? xOf(b.posts.at(-1)) + S.goalGap : b.fromPost ? xOf(b.fromPost) + S.fork + S.goalGap : b.parent ? S.x0 + S.fan + S.fork + S.goalGap : tx0 + S.goalGap]));
  const goalX = Math.max(tx0 + S.goalGap, ...ends.values());
  const W = Math.max(S.w, Math.ceil(goalX + S.goalRight));

  // ── 갈림길: 주제가 갈라져 나온 글. 왼쪽 순서로 번호를 매기고 위에 깃발을 세운다 ──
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
  // 맨 위: 깃발(있으면) → 첫 줄
  const top = flagRows ? S.flag.y + S.flag.subDy + (flagRows - 1) * S.flag.rowH + S.flag.gap : 60;
  const rowY = (row) => top + row * S.lane;
  const H = rowY(Math.max(n, 1) - 1) + S.ruler.dy + S.ruler.bottom;
  const startY = r1(rowY((Math.max(n, 1) - 1) / 2)); // 「시작」은 줄들의 한가운데
  for (const f of flags) { f.titleY = S.flag.y + f.row * S.flag.rowH; f.y1 = f.titleY + 8; f.y2 = H - 50; }

  // ── 점 ──
  const nodes = {};
  for (const p of posts) nodes[p.id] = { x: xOf(p), y: rowY(p.b.row), no: forkNo.get(p) ?? 0 };

  // ── 선: 굽은 구간은 가로 한가운데에 손잡이를 둔 S곡선(서비스 geometry.ts와 같은 곡선) ──
  const beJunctionRow = live.find((b) => b.id === 'be-spring')?.row;
  const lanes = live.map((b) => {
    const y = rowY(b.id === 'be' && !b.posts.length && beJunctionRow !== undefined ? beJunctionRow : b.row);
    // 각 갈래는 마지막 글 뒤에서 끝나고 목표 점과 이름이 붙는다
    const junction = b.id === 'be' && !b.posts.length;
    const endX = junction ? S.x0 + S.fan : ends.get(b.id);
    let d, sx;
    if (b.fromPost) {
      const f = nodes[b.fromPost.id], m = r1(f.x + S.fork / 2);
      sx = f.x; d = `M${f.x} ${f.y}C${m} ${f.y} ${m} ${y} ${r1(f.x + S.fork)} ${y}H${endX}`;
    } else if (b.parent) {
      const parent = live.find((lane) => lane.id === b.parent);
      const py = rowY(parent.id === 'be' && !parent.posts.length && beJunctionRow !== undefined ? beJunctionRow : parent.row), startX = S.x0 + S.fan, m = startX + S.fork / 2;
      sx = startX; d = `M${startX} ${py}C${m} ${py} ${m} ${y} ${startX + S.fork} ${y}H${endX}`;
    } else {
      const m = S.x0 + S.fan / 2;
      sx = S.x0; d = y === startY ? `M${S.x0} ${y}H${endX}` : `M${S.x0} ${startY}C${m} ${startY} ${m} ${y} ${S.x0 + S.fan} ${y}H${endX}`;
    }
    const [head, tail] = fitTail(b.name, 17, W - endX - 20 - 22);
    return { id: b.id, b, y, d, sx, endX, junction, head, tail, nameW: est(head + tail, 17) };
  });

  return { W, H, x0: S.x0, startY, tx0, goalX, top, nodes, lanes, flags };
}
