import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { postsDescription, siteName } from '../data/site';
import { getPosts } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = await getPosts();

  return rss({
    title: siteName,
    description: postsDescription,
    site: context.site!,
    items: posts.map(({ title, date, description, href }) => ({
      title,
      description,
      pubDate: date,
      link: href,
    })),
  });
}
