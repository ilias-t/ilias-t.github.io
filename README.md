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

Copy `src/content/posts/template/` to `src/content/posts/<slug>/` and edit `index.mdx`. The folder name is the URL: `/blog/<slug>/`. Keep the components and scripts the post uses in the same folder.

Write plain Markdown and HTML. What an element is decides its size, face and space, so a post needs no classes or margins. The template shows a figure with a small interactive script, a side note (`<aside>`, placed before the paragraph it sits beside) and fenced code. For a figure wider than the column, add `class="wide"` or `class="bleed"`.

A slider needs no class either, but under a finger it can stop between its steps (`src/scripts/finer.ts`), so a figure should draw any value.

## Drafts

`draft: true` hides a local post: `npm run dev` lists it, marked "Draft", and `npm run build` leaves it out, files and all.
`DRAFTS=1 npm run build` builds with drafts for a private preview. To publish, delete the line or set it to `false`.
The repository is public, so anyone can read a draft that is pushed.

## Add a link to something elsewhere

A post, a repository or an answer on another site. Create `src/content/posts/<slug>.yaml`:

```yaml
title: Post title
date: 2026-01-31
description: One sentence.
url: https://example.com/post
```

The home page lists these and the local posts together, newest first.

## Change the blurb

Edit `blurb` in `src/data/site.ts`.

## Styles

`src/styles/` holds the design system, loaded in this order by `BaseLayout.astro`: `fonts.css`, `tokens.css` (sizes and space), `palette.css` (colour), `base.css` (elements), `brackets.css` (links as they stand up). `code-theme.ts` colours code from the palette. Fonts and their licence are in `public/fonts/`.

To swap the palette, replace `palette.css`; every colour on the site, `theme-color` included, comes from it.
It must give `--paper` (as `light-dark(…, …)`), `--ink`, `--quiet`, `--rule`, `--accent`, and for code `--keyword`, `--string` and `--value`.

## Scripts

`src/scripts/` holds what every page shares; without it the pages still work. `touch.ts` marks what a finger is on. `brackets.ts` stands up the links in anything marked `data-brackets`, and shows the link you left by when you come back. `finer.ts` loads only on a post with a slider.

The boat is on the home page only (`src/components/Boat.astro`). `boat.ts` reads the page, listens and draws; `sailing.ts` is the boat itself, a J/24 in metres and seconds, and `water.ts` the chart it sails by. Neither of those two knows of the page, so they are tested without a browser.
