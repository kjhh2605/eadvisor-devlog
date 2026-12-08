// 글을 읽어 지정 순서로 정리하고, 그래프 · 목록 · 글 페이지가 쓰는 모양으로 바꾼다.
import { getCollection, type CollectionEntry } from 'astro:content';
import { BRANCHES, type Branch } from '../data/branches';
import { SITE } from '../data/site';

export type Post = CollectionEntry<'posts'>;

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

let cached: { posts: Post[] } | undefined;

/** 보여 줄 글 전부(지정 순서 → 이름 순서). */
export async function loadPosts() {
  if (cached) return cached;
  const posts: Post[] = (await getCollection('posts')).filter((p) => import.meta.env.DEV || !p.data.draft).sort(
    (a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id),
  );
  // 잘못 적은 갈래는 빌드에서 바로 알린다
  const ids = new Set(posts.map((p) => p.id));
  for (const p of posts) {
    if (!BRANCHES.some((b) => b.id === p.data.branch)) throw new Error(`글 「${p.id}」의 branch 「${p.data.branch}」가 src/data/branches.ts에 없어요.`);
  }
  for (const b of BRANCHES) {
    if (b.parent && !BRANCHES.some((x) => x.id === b.parent && !x.parent)) throw new Error(`갈래 「${b.id}」의 parent 「${b.parent}」가 분야 갈래가 아니에요.`);
    const has = posts.some((p) => p.data.branch === b.id);
    if (b.parent && has && b.from && !ids.has(b.from)) throw new Error(`갈래 「${b.id}」의 from 「${b.from}」에 해당하는 글이 없어요(갈라져 나온 글의 폴더 이름을 적어요).`);
  }
  cached = { posts };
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

// 글과 함께 둔 이미지를 Vite가 빌드 경로로 변환한다.
const previewImages = import.meta.glob<string>('../content/posts/**/*.{png,jpg,jpeg,gif,webp,avif,svg}', { eager: true, query: '?url', import: 'default' });
const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 첫 ## 구간의 본문과 이미지를 팝오버에 표시한다. */
function previewHtml(post: Post): string {
  const html = post.rendered?.html ?? '';
  // 첫 소제목 앞의 도입부가 있으면 도입부, 없으면 첫 소제목 구간을 표시한다.
  const headings = [...html.matchAll(/<h2\b[^>]*>/gi)];
  const first = headings[0]?.index;
  const intro = first === undefined ? '' : html.slice(0, first);
  const hasIntro = /<img\b/i.test(intro) || intro.replace(/<[^>]*>/g, '').trim().length > 0;
  const end = hasIntro ? first : headings[1]?.index;
  const raw = html.slice(0, end).replace(/<(pre|table|svg|video)\b[\s\S]*?<\/\1>/gi, '');
  const out: string[] = [];
  for (const m of raw.matchAll(/<(h[1-6]|blockquote|li|p)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = m[1].toLowerCase();
    const images: string[] = [];
    const inline = m[2]
      .replace(/<img\b[^>]*>/gi, (image) => {
        const encoded = image.match(/__ASTRO_IMAGE_="([^"]*)"/i)?.[1];
        let src = '', alt = '';
        if (encoded) {
          try {
            const data = JSON.parse(encoded.replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
            src = data.src; alt = data.alt ?? '';
          } catch { return ''; }
        } else {
          src = image.match(/\bsrc="([^"]*)"/i)?.[1] ?? '';
          alt = image.match(/\balt="([^"]*)"/i)?.[1] ?? '';
        }
        if (!/^(?:https?:\/\/|\/)/i.test(src)) {
          src = previewImages[`../content/posts/${catOf(post).id}/${post.id}/${src.replace(/^\.\//, '')}`] ?? '';
        }
        if (!/^(?:https?:\/\/|\/)/i.test(src)) return '';
        images.push(`<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" loading="lazy">`);
        return `%%PREVIEWIMAGE${images.length - 1}%%`;
      })
      .replace(/<(\/?)(strong|b|em|i|code)\b[^>]*>/gi, '<$1$2>')
      .replace(/<(?!\/?(?:strong|b|em|i|code)>)[^>]+>/gi, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/%%PREVIEWIMAGE(\d+)%%/g, (_, index) => images[Number(index)]);
    if (!inline) continue;
    const cls = tag.startsWith('h') ? 'pv-h' : tag === 'li' ? 'pv-li' : tag === 'blockquote' ? 'pv-q' : 'pv-p';
    out.push(`<span class="${cls}">${inline}</span>`);
  }
  return out.join('');
}

/** 그래프 스크립트에 넘기는 데이터 */
export function graphData(posts: Post[]) {
  return {
    base: import.meta.env.BASE_URL,
    start: { label: SITE.start.label },
    branches: BRANCHES,
    posts: [...posts].sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id)).map((p) => ({
      id: p.id,
      br: p.data.branch,
      title: p.data.title,
      concl: p.data.decided,
      preview: previewHtml(p),
    })),
  };
}
