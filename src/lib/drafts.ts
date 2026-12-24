// The one switch for drafts: on in `astro dev`, and in a build run with DRAFTS=1.
export const showDrafts = import.meta.env.DEV || process.env.DRAFTS === '1';
