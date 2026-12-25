import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPosts, byYear, hostOf, type PostEntry } from '../src/lib/post-rules.ts';

const local = (id: string, date: string, draft = false): PostEntry => ({
  id,
  filePath: `src/content/posts/${id}/index.mdx`,
  data: { kind: 'local', title: id, description: id, date: new Date(date), draft },
});

const external = (id: string, date: string): PostEntry => ({
  id,
  filePath: `src/content/posts/${id}.yaml`,
  data: {
    kind: 'external',
    title: id,
    description: id,
    date: new Date(date),
    url: `https://www.example.com/${id}`,
  },
});

const ids = (entries: PostEntry[]) => buildPosts(entries).map((post) => post.entry.id);

test('hostOf keeps subdomains and drops only a leading www', () => {
  assert.equal(hostOf('https://www.moonbounce.ai/blog/what-is-art'), 'moonbounce.ai');
  assert.equal(hostOf('https://blog.example.com:8443/a?b=c'), 'blog.example.com');
  assert.equal(hostOf('https://wwwexample.com'), 'wwwexample.com');
});

test('hostOf calls a well-known site by its name', () => {
  assert.equal(hostOf('https://github.com/ilias-t/agent-inbox'), 'GitHub');
  assert.equal(hostOf('https://stackoverflow.com/a/31144242'), 'Stack Overflow');
});

test('only a draft is marked as one', () => {
  const entries = [local('draft', '2026-01-03', true), local('done', '2026-01-02'), external('away', '2026-01-01')];

  assert.deepEqual(buildPosts(entries).map((post) => post.draft), [true, false, false]);
});

test('posts of both kinds sort newest first', () => {
  const entries = [local('old', '2025-01-01'), external('new', '2026-01-01'), local('mid', '2025-06-01')];

  assert.deepEqual(ids(entries), ['new', 'mid', 'old']);
});

test('posts are grouped by the year of their date, newest first', () => {
  const posts = buildPosts([local('a', '2025-01-01'), local('b', '2026-12-31'), local('c', '2025-12-31')]);
  const years = byYear(posts).map(({ year, posts }) => [year, posts.map((post) => post.title)]);

  assert.deepEqual(years, [[2026, ['b']], [2025, ['c', 'a']]]);
});

test('local posts link here and external posts link away', () => {
  const [away, here] = buildPosts([local('here', '2025-01-01'), external('away', '2026-01-01')]);

  assert.deepEqual([here.href, here.host], ['/blog/here/', null]);

  const [unpublished] = buildPosts([local('here', '2026-01-01', true)]);
  assert.equal(unpublished!.href, '/drafts/here/');
  assert.deepEqual([away.href, away.host], ['https://www.example.com/away', 'example.com']);
});

test('a post in the wrong kind of file is rejected', () => {
  const misplacedLocal = { ...local('a', '2026-01-01'), filePath: 'a.yaml' };
  const misplacedExternal = { ...external('b', '2026-01-01'), filePath: 'b/index.mdx' };

  for (const entry of [misplacedLocal, misplacedExternal]) {
    assert.throws(() => buildPosts([entry]), /external posts are/);
  }
});
