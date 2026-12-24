import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import codeTheme from './src/styles/code-theme.ts';

export default defineConfig({
  site: 'https://iliastsangaris.com',
  // GitHub Pages serves each page as a directory index.
  trailingSlash: 'always',
  // The home page lists the posts.
  redirects: { '/blog/': '/' },
  integrations: [mdx(), sitemap()],
  markdown: { shikiConfig: { theme: codeTheme } },
});
