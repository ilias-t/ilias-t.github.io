import { getCollection } from 'astro:content';
import { buildPosts } from './post-rules';

/** Every post with a page or a link, newest first, drafts too. */
export const getPostsAndDrafts = async () => buildPosts(await getCollection('posts'));

/** Every published post, newest first. A draft has a page, but no list, feed or sitemap has it. */
export const getPosts = async () => (await getPostsAndDrafts()).filter((post) => !post.draft);
