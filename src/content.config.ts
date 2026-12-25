import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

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
  loader: files,
  schema: z.union([external, local]),
});

export const collections = { posts };
