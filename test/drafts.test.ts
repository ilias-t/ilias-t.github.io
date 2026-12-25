// Builds the site around a throwaway draft that has a picture, a script and a style of its own.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const slug = 'draft-test-fixture';
const folder = join('src/content/posts', slug);

const fixture = {
  'index.mdx': `---
title: Fixture title
date: 2000-01-01
description: Fixture description
draft: true
---

import Figure from './Figure.astro';

![Fixture alt](./fixture-picture.svg)

<Figure />
`,
  'Figure.astro': `<p class="fixture">Fixture figure</p>
<style>.fixture { --fixture: fixture-style; }</style>
<script>console.log('fixture-script');</script>
`,
  'fixture-picture.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><title>fixture-picture</title></svg>`,
};

const output = mkdtempSync(join(tmpdir(), 'drafts-'));

/** Every file of the build, by path, with its contents. */
let files: { path: string; text: string }[];

before(() => {
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of Object.entries(fixture)) writeFileSync(join(folder, name), text);
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', output], { stdio: 'pipe' });
  files = readdirSync(output, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { path: path.slice(output.length + 1), text: readFileSync(path, 'utf8') };
    });
});

after(() => {
  rmSync(folder, { recursive: true, force: true });
  rmSync(output, { recursive: true, force: true });
});

const read = (path: string) => files.find((file) => file.path === path)?.text ?? '';

test('a draft has a page at its own address, marked as one and kept from search engines', () => {
  const page = read(`blog/${slug}/index.html`);

  assert.match(page, /Fixture figure/);
  assert.match(page, /<time[^>]*>Draft · Jan 2000<\/time>/);
  assert.match(page, /<meta name="robots" content="noindex">/);
});

test('nothing else on the site mentions a draft', () => {
  // A draft's own scripts, styles and pictures are in _astro, under names that only its page knows.
  const others = files.filter((file) => !file.path.startsWith('_astro/') && !file.path.startsWith(`blog/${slug}/`));

  for (const list of ['index.html', 'blog/index.html', 'rss.xml', 'sitemap-0.xml']) assert.ok(read(list), list);
  assert.deepEqual(others.filter((file) => /fixture/i.test(`${file.path}\n${file.text}`)).map((file) => file.path), []);
});
