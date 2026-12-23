# iliastsangaris.com

Static site built with [Astro](https://docs.astro.build). Pushes to `master` deploy to GitHub Pages.

## Run

Needs the Node version in `.nvmrc`.

```sh
npm install
npm run dev      # http://localhost:4321, drafts included
npm test
npm run check
npm run build    # output in dist/
```

## Add a local post

Copy `src/content/posts/template/` to `src/content/posts/<slug>/` and edit `index.mdx`. The folder name is the URL: `/blog/<slug>/`. Keep the components and scripts the post uses in the same folder. Remove `draft: true` to publish.

Write plain Markdown and HTML. What an element is decides its size, face and space, so a post needs no classes or margins. The template shows a figure with a small interactive script, a side note (`<aside>`, placed before the paragraph it sits beside) and fenced code. For a figure wider than the column, add `class="wide"` or `class="bleed"`.

## Add an external post

Create `src/content/posts/<slug>.yaml`:

```yaml
title: Post title
date: 2026-01-31
description: One sentence.
url: https://example.com/post
```

## Change the blurb

Edit `blurb` in `src/data/site.ts`.

## Styles

`src/styles/` holds the design system, loaded in this order by `BaseLayout.astro`: `fonts.css`, `tokens.css` (sizes and space), `palette.css` (colour), `base.css` (elements). `code-theme.ts` colours code from the palette. Fonts and their licence are in `public/fonts/`.

To swap the palette, replace `palette.css` with one that defines the same custom properties: `--paper`, `--ink`, `--quiet`, `--rule` and `--accent`, plus `--keyword`, `--string` and `--value` for code.
