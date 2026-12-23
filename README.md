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

## Add an external post

Create `src/content/posts/<slug>.yaml`:

```yaml
title: Post title
date: 2026-01-31
description: One sentence.
url: https://example.com/post
```
