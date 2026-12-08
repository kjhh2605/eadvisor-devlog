# Repository Guidelines

## Project Structure

This is an Astro-based decision log for E-Advisor. Routes live in `src/pages/`, reusable UI in `src/components/`, and the shared page shell in `src/layouts/`. Site and branch definitions are in `src/data/`; post loading and ordering are in `src/lib/posts.ts`. Roadmap browser scripts are in `src/scripts/roadmap/`, and shared CSS and design tokens are in `src/styles/`. Static assets belong in `public/`. Each post has its own folder under `src/content/posts/`, containing `index.md` and its images.

## Development and Build Commands

Use Node.js 22.23.4 or newer and pnpm 10.33.2.

- `pnpm install` installs dependencies from the lockfile.
- `pnpm dev` starts the local server at `http://localhost:4321`.
- `pnpm build` generates the static site in `dist/`.
- `pnpm preview` serves the production build locally.
- `pnpm new my-decision --branch plan --title "제목"` scaffolds a draft post; choose a branch ID from `src/data/branches.ts`.

## Content and Coding Conventions

Follow the surrounding Astro, TypeScript, JavaScript, and CSS style: two-space indentation, single-quoted JavaScript strings, and descriptive names. Components use PascalCase; post slugs use lowercase letters, numbers, and hyphens. Post frontmatter requires `title`, `date`, `branch`, and `decided`; `draft` defaults to false. Remove `draft: true` when a post is ready to publish. Keep post images alongside their Markdown and reference them relatively, for example `![설명](./image.png)`.

## Verification

There is no configured test framework, lint command, or coverage threshold. Run `pnpm build` for changes and inspect affected pages with `pnpm dev` or `pnpm preview`, including navigation and responsive layouts when relevant. Check draft visibility and image links for content changes.

## Commits, Pull Requests, and Deployment

The existing history uses a short prefixed subject, such as `init: E-Advisor 의사결정 기록 블로그`. Use a similarly concise, descriptive subject. Pull requests should explain the change and verification performed, link relevant issues when available, and include screenshots for visible UI changes. Pushing to `main` triggers the GitHub Pages workflow. Preserve base-path-aware links: `astro.config.mjs` configures the repository path for Pages and supports a custom domain through `SITE_URL`.
