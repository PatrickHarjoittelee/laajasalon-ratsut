// The parent brochure's public link contains only a UI intent, never a credential.
// Existing invitation and account recovery links always take precedence.
export function accountEntry(search, hasInvite = false) {
  return !hasInvite && new URLSearchParams(search).get('tili') === '1';
}

export function withoutAccountEntry(href) {
  const url = new URL(href);
  url.searchParams.delete('tili');
  return url.pathname + url.search + url.hash;
}
