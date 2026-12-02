// 글을 읽어 날짜 순서로 정리하고, 그래프 · 목록 · 글 페이지가 쓰는 모양으로 바꾼다.
import { getCollection, type CollectionEntry } from 'astro:content';
import { BRANCHES, type Branch } from '../data/branches';
import { SITE } from '../data/site';

export type Post = CollectionEntry<'posts'> | CollectionEntry<'samples'>;

/** 날짜를 2026-11-12 꼴로(머리말의 날짜는 UTC 자정으로 읽힌다) */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export const dotDate = (d: Date) => isoDate(d).replaceAll('-', '.');
/** 11.12 꼴 */
export const shortDate = (d: Date) => isoDate(d).slice(5).replace('-', '.');
/** 그 글의 주소. BASE_URL은 /로 끝난다 */
export const postUrl = (id: string) => `${import.meta.env.BASE_URL}posts/${encodeURI(id)}/`;
/** 첫 화면의 카드 보기에서 그 분야가 놓인 자리 */
export const catUrl = (id: string) => `${import.meta.env.BASE_URL}#b-${id}`;

/** 분야: 「시작」에서 뻗는 갈래(갈라진 갈래는 빼고) */
export const CATS = BRANCHES.filter((b) => !b.parent);
export const branchOf = (id: string) => BRANCHES.find((b) => b.id === id)!;
/** 그 글이 속한 분야(갈라진 갈래의 글이면 그 갈래가 속한 분야) */
export const catOf = (p: Post): Branch => {
  const b = branchOf(p.data.branch);
  return b.parent ? branchOf(b.parent) : b;
};
/** 분야 · 갈라진 주제를 함께 적은 이름(예: 화면 설계 · 시간표) */
export const laneName = (p: Post) => {
  const b = branchOf(p.data.branch);
  return b.parent ? `${branchOf(b.parent).name} · ${b.name}` : b.name;
};

let cached: { posts: Post[]; sample: boolean } | undefined;

/** 보여 줄 글 전부(날짜 → 이름 순서). sample = 견본 글이 섞여 있는지 */
export async function loadPosts() {
  if (cached) return cached;
  const real = (await getCollection('posts')).filter((p) => import.meta.env.DEV || !p.data.draft);
  const sample = SITE.samples === 'on' || (SITE.samples === 'auto' && real.length === 0);
  const posts: Post[] = [...real, ...(sample ? await getCollection('samples') : [])].sort(
    (a, b) => a.data.date.getTime() - b.data.date.getTime() || a.id.localeCompare(b.id),
  );
  // 잘못 적은 갈래는 빌드에서 바로 알린다
  const ids = new Set(posts.map((p) => p.id));
  for (const p of posts) {
    if (!BRANCHES.some((b) => b.id === p.data.branch)) throw new Error(`글 「${p.id}」의 branch 「${p.data.branch}」가 src/data/branches.ts에 없어요.`);
  }
  for (const b of BRANCHES) {
    if (b.parent && !BRANCHES.some((x) => x.id === b.parent && !x.parent)) throw new Error(`갈래 「${b.id}」의 parent 「${b.parent}」가 분야 갈래가 아니에요.`);
    const has = posts.some((p) => p.data.branch === b.id);
    if (b.parent && has && !(b.from && ids.has(b.from))) throw new Error(`갈래 「${b.id}」의 from 「${b.from}」에 해당하는 글이 없어요(갈라져 나온 글의 폴더 이름을 적어요).`);
  }
  cached = { posts, sample };
  return cached;
}

/** 한 분야의 글을 읽는 순서대로 엮은 것. 글 하나 아래에 거기서 갈라져 나온 주제의 글이 매달린다 */
export interface ThreadNode {
  post: Post;
  forks: { branch: Branch; nodes: ThreadNode[] }[];
}
export function threadOf(posts: Post[], cat: Branch): ThreadNode[] {
  const subs = BRANCHES.filter((b) => b.parent === cat.id);
  const used = new Set<string>();
  const nodesOf = (branchId: string): ThreadNode[] =>
    posts
      .filter((p) => p.data.branch === branchId)
      .map((post) => ({
        post,
        forks: subs
          .filter((s) => s.from === post.id && !used.has(s.id))
          .map((branch) => (used.add(branch.id), { branch, nodes: nodesOf(branch.id) }))
          .filter((f) => f.nodes.length),
      }));
  const top = nodesOf(cat.id);
  // 갈라져 나온 글이 이 분야 밖에 있는 갈래는 맨 뒤에 붙인다
  const rest = subs.filter((s) => !used.has(s.id)).map((branch) => ({ branch, nodes: nodesOf(branch.id) })).filter((f) => f.nodes.length);
  if (rest.length && top.length) top.at(-1)!.forks.push(...rest);
  return top.length ? top : rest.flatMap((f) => f.nodes);
}
const flatten = (nodes: ThreadNode[]): Post[] => nodes.flatMap((n) => [n.post, ...n.forks.flatMap((f) => flatten(f.nodes))]);

/** 처음부터 끝까지 읽는 순서: 분야 순서대로, 분야 안에서는 엮인 순서대로 */
export const readingOrder = (posts: Post[]): Post[] => CATS.flatMap((c) => flatten(threadOf(posts, c)));

/** 그래프 스크립트에 넘기는 데이터 */
export function graphData(posts: Post[]) {
  return {
    base: import.meta.env.BASE_URL,
    start: SITE.start,
    intro: SITE.intro.slice(0, 5),
    branches: BRANCHES,
    posts: posts.map((p) => ({ id: p.id, br: p.data.branch, date: isoDate(p.data.date), title: p.data.title, concl: p.data.decided })),
  };
}
