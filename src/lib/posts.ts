import { getCollection } from 'astro:content';
import { buildPosts } from './post-rules';

/** Every post, newest first. A hidden draft is not in the collection (see `content.config.ts`). */
export async function getPosts() {
  return buildPosts(await getCollection('posts'));
}
