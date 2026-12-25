import { globSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import codeTheme from './src/styles/code-theme.ts';

// The sitemap cannot see the posts' front matter, so it is read here.
const drafts = globSync('src/content/posts/*/index.mdx')
  .filter((file) => /^draft: *true\b/m.test(readFileSync(file, 'utf8').split(/^---$/m)[1] ?? ''))
  .map((file) => basename(dirname(file)));

export default defineConfig({
  site: 'https://iliastsangaris.com',
  // GitHub Pages serves each page as a directory index.
  trailingSlash: 'always',
  integrations: [mdx(), sitemap({ filter: (page) => !drafts.some((slug) => page.endsWith(`/blog/${slug}/`)) })],
  markdown: { shikiConfig: { theme: codeTheme } },
});
