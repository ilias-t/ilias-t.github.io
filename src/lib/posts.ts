import { getCollection } from 'astro:content';
import { buildPosts } from './post-rules';

/** Every published post, newest first. Drafts are included in `astro dev` only. */
export async function getPosts() {
  return buildPosts(await getCollection('posts'), { includeDrafts: import.meta.env.DEV });
}
