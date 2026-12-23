import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://iliastsangaris.com',
  // GitHub Pages serves each page as a directory index.
  trailingSlash: 'always',
  integrations: [mdx(), sitemap()],
});
