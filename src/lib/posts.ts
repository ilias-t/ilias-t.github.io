import { getCollection } from 'astro:content';
import { buildPosts } from './post-rules';

const everything = async () => buildPosts(await getCollection('posts'));

/** Every published post, newest first. */
export const getPosts = async () => (await everything()).filter((post) => !post.draft);

/** Every draft, newest first. They have pages under `/drafts/`, which nothing links to. */
export const getDrafts = async () => (await everything()).filter((post) => post.draft);
