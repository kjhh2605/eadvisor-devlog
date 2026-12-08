// 글 모음 정의. 글 하나 = 폴더 하나(src/content/posts/<분야>/<글 이름>/index.md + 그 글의 그림).
// 폴더 이름이 글의 id이자 주소(/posts/<글 이름>/)가 된다.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const schema = z.object({
  /** 글 제목 */
  title: z.string(),
  /** 그래프에서 글을 배치하는 순서 */
  order: z.number().default(0),
  /** 갈래 id (src/data/branches.ts) */
  branch: z.string(),
  /** 정한 것 한 줄. 그래프의 카드와 목록, 글 머리에 보인다 */
  decided: z.string(),
  /** true면 개발 서버에서만 보이고 배포에는 빠진다 */
  draft: z.boolean().default(false),
});

const folderId = ({ entry }: { entry: string }) => entry.replace(/\/index\.md$/, '').split('/').at(-1)!;

export const collections = {
  posts: defineCollection({ loader: glob({ base: './src/content/posts', pattern: '*/*/index.md', generateId: folderId }), schema }),
};
