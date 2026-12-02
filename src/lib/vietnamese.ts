/** Remove Vietnamese diacritics and đ/Đ for bank account names. */
export function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Fold Vietnamese text for case- and diacritic-insensitive search matching. */
export function foldVietnameseText(value: string | null | undefined): string {
  if (!value) return '';
  return removeVietnameseTones(value)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Return true when every whitespace-separated folded token of `query`
 * appears in the combined folded searchable `fields`.
 */
export function matchesVietnameseSearch(
  query: string | null | undefined,
  ...fields: Array<string | null | undefined>
): boolean {
  const foldedQuery = foldVietnameseText(query);
  if (!foldedQuery) return true;
  const haystack = fields.map(foldVietnameseText).filter(Boolean).join(' ');
  if (!haystack) return false;
  return foldedQuery.split(' ').every(token => haystack.includes(token));
}
