import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { showDrafts } from './lib/drafts';

const shared = {
  title: z.string().min(1),
  date: z.coerce.date(),
  description: z.string().min(1),
};

// Strict objects make a mix of the two kinds (say, `url` with `draft`) an error.
const external = z
  .strictObject({ ...shared, url: z.url({ protocol: /^https$/ }) })
  .transform((data) => ({ kind: 'external' as const, ...data }));

const local = z
  .strictObject({ ...shared, draft: z.boolean().default(false) })
  .transform((data) => ({ kind: 'local' as const, ...data }));

// The template is there to be copied, and is never a page itself.
const files = glob({ base: './src/content/posts', pattern: ['!(template)/index.mdx', '*.yaml'] });

const posts = defineCollection({
  // A hidden draft is left out here, not only off the lists: the pictures of any loaded post reach dist.
  loader: {
    ...files,
    async load(context) {
      await files.load(context);
      if (showDrafts) return;
      for (const [id, { data }] of context.store.entries()) {
        if (data.draft) context.store.delete(id);
      }
    },
  },
  schema: z.union([external, local]),
});

export const collections = { posts };
