// Builds the site twice around a throwaway draft that has a picture, a script and a style of its own.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

const slug = 'draft-test-fixture';
const folder = join('src/content/posts', slug);

const files = {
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

/** Every file of a build, by path, with its contents. */
function build(name: string, drafts: '' | '1') {
  const dir = join(output, name);
  execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', dir], {
    env: { ...process.env, DRAFTS: drafts },
    stdio: 'pipe',
  });

  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { path: path.slice(dir.length + 1), text: readFileSync(path, 'utf8') };
    });
}

let preview: ReturnType<typeof build>;
let normal: ReturnType<typeof build>;

before(() => {
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  // In this order, so that anything cached by the preview would show up in the normal build.
  preview = build('preview', '1');
  normal = build('normal', '');
});

after(() => {
  rmSync(folder, { recursive: true, force: true });
  rmSync(output, { recursive: true, force: true });
});

test('a DRAFTS=1 build has the draft, marked as one', () => {
  const read = (path: string) => preview.find((file) => file.path === path)?.text ?? '';
  const page = read(`blog/${slug}/index.html`);
  const everything = preview.map((file) => file.text).join('\n');

  assert.match(page, /Fixture figure/);
  assert.match(page, /<time[^>]*>Draft · Jan 2000<\/time>/);
  assert.match(read('index.html'), /Fixture title[^]*<small[^>]*>Draft<\/small>/);
  assert.match(read('rss.xml'), /Fixture title/);
  assert.match(read('sitemap-0.xml'), new RegExp(slug));
  for (const own of ['fixture-style', 'fixture-script', '<title>fixture-picture']) {
    assert.ok(everything.includes(own), own);
  }
});

test('a normal build has no trace of the draft', () => {
  const traces = normal.filter((file) => /fixture/i.test(`${file.path}\n${file.text}`));

  assert.deepEqual(traces.map((file) => file.path), []);
});
