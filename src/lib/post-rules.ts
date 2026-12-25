// Pure rules, kept apart from `posts.ts` so Node can test them without Astro.

export interface PostEntry {
  id: string;
  filePath?: string;
  data: { title: string; date: Date; description: string } & (
    | { kind: 'local'; draft: boolean }
    | { kind: 'external'; url: string }
  );
}

export interface Post<Entry extends PostEntry = PostEntry> {
  title: string;
  date: Date;
  description: string;
  draft: boolean;
  href: string;
  /** Where an external post is, by name; `null` for posts on this site. */
  host: string | null;
  entry: Entry;
}

/** Sites better known by their name than by their address. */
const siteNames: Record<string, string> = {
  'github.com': 'GitHub',
  'stackoverflow.com': 'Stack Overflow',
};

export function hostOf(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return siteNames[host] ?? host;
}

function toPost<Entry extends PostEntry>(entry: Entry): Post<Entry> {
  const { data, id, filePath } = entry;

  // The schema cannot see file names, so a misplaced post is caught here.
  if ((data.kind === 'external') !== Boolean(filePath?.endsWith('.yaml'))) {
    throw new Error(
      `${filePath}: external posts are <slug>.yaml with a url; local posts are <slug>/index.mdx without one.`,
    );
  }

  const draft = data.kind === 'local' && data.draft;

  return {
    title: data.title,
    date: data.date,
    description: data.description,
    draft,
    href: data.kind === 'external' ? data.url : `/${draft ? 'drafts' : 'blog'}/${id}/`,
    host: data.kind === 'external' ? hostOf(data.url) : null,
    entry,
  };
}

/** The posts of each year, both in the order they came in. */
export function byYear<P extends Pick<Post, 'date'>>(posts: P[]): { year: number; posts: P[] }[] {
  const years = new Map<number, P[]>();
  for (const post of posts) {
    // Front matter dates are midnight UTC.
    const year = post.date.getUTCFullYear();
    years.set(year, [...(years.get(year) ?? []), post]);
  }
  return [...years].map(([year, posts]) => ({ year, posts }));
}

/** Newest first. */
export function buildPosts<Entry extends PostEntry>(entries: Entry[]): Post<Entry>[] {
  return entries
    .map(toPost)
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.title.localeCompare(b.title));
}
