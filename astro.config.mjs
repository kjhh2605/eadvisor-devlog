import { defineConfig } from 'astro/config';

// GitHub Actions에서 빌드할 때는 저장소 이름으로 주소를 정한다.
//   <계정>.github.io 저장소  → https://<계정>.github.io/
//   그 밖의 저장소           → https://<계정>.github.io/<저장소>/
// 내 도메인을 붙이면 SITE_URL(예: https://example.com)을 주고 public/CNAME을 둔다. 이때 base는 '/'가 된다.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
const custom = process.env.SITE_URL;
const userSite = owner && repo === `${owner}.github.io`;

export default defineConfig({
  site: custom ?? (owner ? `https://${owner}.github.io` : 'http://localhost:4321'),
  base: custom || !owner || userSite ? '/' : `/${repo}`,
  trailingSlash: 'always',
  // 링크에 마우스를 올리면 그 페이지를 미리 받아 둔다(글을 누르면 바로 뜬다)
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
