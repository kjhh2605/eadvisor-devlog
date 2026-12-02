// 글 모음 정의. 글 하나 = 폴더 하나(src/content/posts/<글 이름>/index.md + 그 글의 그림).
// 폴더 이름이 글의 id이자 주소(/posts/<글 이름>/)가 된다.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const schema = z.object({
  /** 글 제목 */
  title: z.string(),
  /** 결정한 날. 그래프에서의 순서를 정한다 */
  date: z.coerce.date(),
  /** 갈래 id (src/data/branches.ts) */
  branch: z.string(),
  /** 정한 것 한 줄. 그래프의 카드와 목록, 글 머리에 보인다 */
  decided: z.string(),
  /** true면 개발 서버에서만 보이고 배포에는 빠진다 */
  draft: z.boolean().default(false),
});

const folderId = ({ entry }: { entry: string }) => entry.replace(/\/index\.md$/, '');

export const collections = {
  posts: defineCollection({ loader: glob({ base: './src/content/posts', pattern: '*/index.md', generateId: folderId }), schema }),
  // 견본 글. 실제 글이 한 편도 없을 때만 대신 보인다(src/data/site.ts의 samples)
  samples: defineCollection({ loader: glob({ base: './src/content/samples', pattern: '*/index.md', generateId: folderId }), schema }),
};
