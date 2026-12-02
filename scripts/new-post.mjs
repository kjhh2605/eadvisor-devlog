#!/usr/bin/env node
// 새 글 폴더를 만든다.
//   pnpm new <글 이름> --branch <갈래 id> [--title "제목"] [--date 2026-12-03]
//   예: pnpm new no-collab-filter --branch plan --title "협업 필터링을 쓰지 않기로"
// 글 이름은 주소(/posts/<글 이름>/)가 되므로 영어 소문자 · 숫자 · 하이픈으로 짓는다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const branch = opt('branch'), title = opt('title'), date = opt('date') ?? new Date().toLocaleDateString('sv-SE'); // sv-SE = 2026-12-03 꼴
const slug = args[0];

// 갈래 목록은 branches.ts에서 읽는다(id와 이름만)
const branches = [...readFileSync(join(root, 'src/data/branches.ts'), 'utf8').matchAll(/\{ id: '([^']+)', name: '([^']+)'/g)].map((m) => ({ id: m[1], name: m[2] }));
const list = branches.map((b) => `  ${b.id.padEnd(12)} ${b.name}`).join('\n');
const fail = (msg) => { console.error(`${msg}\n\n쓰는 법: pnpm new <글 이름> --branch <갈래 id> [--title "제목"] [--date YYYY-MM-DD]\n\n갈래:\n${list}`); process.exit(1); };

if (!slug) fail('글 이름을 적어 주세요.');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) fail(`글 이름 「${slug}」에는 영어 소문자 · 숫자 · 하이픈만 쓸 수 있어요.`);
if (!branch) fail('어느 갈래의 글인지 --branch로 알려 주세요.');
if (!branches.some((b) => b.id === branch)) fail(`갈래 「${branch}」가 src/data/branches.ts에 없어요.`);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(`날짜 「${date}」는 2026-12-03처럼 적어 주세요.`);

const dir = join(root, 'src/content/posts', slug);
if (existsSync(dir) || existsSync(join(root, 'src/content/samples', slug))) fail(`「${slug}」라는 글이 이미 있어요.`);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'index.md'), `---
title: ${JSON.stringify(title ?? '제목을 적어요')}
date: ${date}
branch: ${branch}
decided: "정한 것을 한 문장으로 적어요. 그래프의 카드와 목록, 글 머리에 보여요."
draft: true
---

## 어떤 상황이었나

결정이 필요했던 상황을 적어요. 이 프로젝트를 처음 보는 사람도 따라올 수 있게 배경부터 써요.

## 살펴본 것

놓고 견준 안과 각각의 좋은 점 · 걸리는 점을 적어요. 그림은 이 폴더에 넣고 \`![설명](./그림.png)\`처럼 불러와요.

## 왜 그렇게 정했나

고른 안과 그 까닭을 중요한 순서로 적어요.

## 남은 것

이 결정으로 포기한 것, 나중에 다시 볼 것을 적어요.
`);
console.log(`만들었어요: src/content/posts/${slug}/index.md\n다 쓰면 머리말의 draft: true 줄을 지워야 배포에 나와요.`);
