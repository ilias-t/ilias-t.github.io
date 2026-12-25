# iliastsangaris.com

Static site built with [Astro](https://docs.astro.build). Pushes to `master` deploy to GitHub Pages.

## Run

Needs the Node version in `.nvmrc`.

```sh
npm install
npm run dev      # http://localhost:4321
npm test
npm run check
npm run build    # output in dist/
```

## Add a local post

Copy `src/content/posts/template/` to `src/content/posts/<slug>/` and edit `index.mdx`. The folder name is the URL: `/blog/<slug>/`. Keep the components and scripts the post uses in the same folder.

Write plain Markdown and HTML. What an element is decides its size, face and space, so a post needs no classes or margins. The template shows a figure with a small interactive script, a side note (`<aside>`, placed before the paragraph it sits beside) and fenced code. For a figure wider than the column, add `class="wide"` or `class="bleed"`. What closes a post, its sources for one, goes in a `<footer>` and is set small.

A slider needs no class either, but under a finger it can stop between its steps (`src/scripts/finer.ts`), so a figure should draw any value.

## Drafts

A draft is a post that nothing links to. `draft: true` gives it a page at its own address, `/blog/<slug>/`, says there that it is a draft, and keeps it off the lists, the feed and the sitemap, and out of search engines.
To read one, type its address. To publish it, delete the line or set it to `false`; the address stays the same.
A draft is not private: anyone who knows the address, or looks in this public repository, can read it.

## Add a link to something elsewhere

A post on another site. Create `src/content/posts/<slug>.yaml`:

```yaml
title: Post title
date: 2026-01-31
description: One sentence.
url: https://example.com/post
```

The home page lists the newest six of these and the local posts together. From the seventh on it links to `/blog/`, which has them all by year.

## Change the blurb

Edit `blurb` in `src/data/site.ts`.

## Styles

`src/styles/` holds the design system, loaded in this order by `BaseLayout.astro`: `fonts.css`, `tokens.css` (sizes and space), `palette.css` (colour), `base.css` (elements), `brackets.css` (links as they stand up). `code-theme.ts` colours code from the palette. Fonts and their licence are in `public/fonts/`. The icon is drawn in `public/favicon.svg`, in the palette's own colours; the two PNGs beside it are pictures of it.

To swap the palette, replace `palette.css`; every colour on the site, `theme-color` included, comes from it.
It must give `--paper` (as `light-dark(…, …)`), `--ink`, `--quiet`, `--rule`, `--accent`, and for code `--keyword`, `--string` and `--value`.

## Scripts

`src/scripts/` holds what every page shares; without it the pages still work. `touch.ts` marks what a finger is on. `brackets.ts` stands up the links in anything marked `data-brackets`, and shows the link you left by when you come back. `finer.ts` loads only on a post with a slider.

`src/scripts/boat/` is the boat and its sea, on the home page only (`Boat.astro`). `boat.ts` keeps the time and decides what happens; `page.ts` measures the page, `hands.ts` listens and `drawing.ts` draws. What the boat and the water do is worked out in metres and seconds by files that know nothing of the page, and are tested without a browser: `j24.ts`, `sailing.ts` and `routes.ts` for the boat, `water.ts`, `waves.ts`, `lee.ts`, `marks.ts` and `wake.ts` for the water. Finding a way takes a while, so `ask.ts` has it done in a worker, `pilot.ts`.
