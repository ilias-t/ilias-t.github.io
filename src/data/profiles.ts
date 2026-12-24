interface Profile {
  label: string;
  url: `https://${string}`;
}

export const profiles: readonly Profile[] = [
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/iliastsangaris/' },
  { label: 'GitHub', url: 'https://github.com/ilias-t' },
  { label: 'Stack Overflow', url: 'https://stackoverflow.com/users/3015469/iliast' },
  { label: 'Twitter', url: 'https://x.com/_iliast_' },
  {
    label: 'PGP',
    url: 'https://gist.githubusercontent.com/ilias-t/0d0c1252c28db285d6701666e0ebc2d7/raw/4b68822665461a523e94843962d8d253faf1c766/IliasTsangarisPublicKey.asc',
  },
];
