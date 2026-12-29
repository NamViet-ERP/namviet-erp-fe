export interface MaterialSortOrderRuleDto {
  prefix: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export type MaterialSortOrderRule = MaterialSortOrderRuleDto;

export interface MaterialSortOrderSettingsDto {
  rules: MaterialSortOrderRuleDto[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface MaterialSortOrderPrefixSuggestionDto {
  prefix: string;
  materialCount: number;
  sampleCodes: string[];
  suggestedLabel: string | null;
  alreadyConfigured: boolean;
}

interface CompiledSortRule {
  normalizedPrefix: string;
  rank: number;
}

export function normalizeSortPrefix(prefix: string): string {
  return (prefix ?? '').trim().toUpperCase();
}

function isAsciiDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 48 && code <= 57;
}

function tokenizeNaturalRuns(value: string): string[] {
  if (!value) return [];
  const runs: string[] = [];
  let start = 0;
  let prevDigit = isAsciiDigit(value[0]);

  for (let i = 1; i < value.length; i += 1) {
    const currDigit = isAsciiDigit(value[i]);
    if (currDigit !== prevDigit) {
      runs.push(value.slice(start, i));
      start = i;
      prevDigit = currDigit;
    }
  }
  runs.push(value.slice(start));
  return runs;
}

/**
 * Exact client mirror of BE NaturalStringComparer:
 * - Splits digit vs non-digit runs
 * - Compares numeric runs by stripped-leading-zero length then digits (arbitrary precision)
 * - Tie-breaks numerically equal runs (e.g. "2" vs "02") by original token length
 * - Compares non-digit runs case-insensitively
 */
export function compareNaturalCode(a?: string | null, b?: string | null): number {
  const left = (a ?? '').trim();
  const right = (b ?? '').trim();
  if (left === right) return 0;

  const leftRuns = tokenizeNaturalRuns(left);
  const rightRuns = tokenizeNaturalRuns(right);
  const minLen = Math.min(leftRuns.length, rightRuns.length);

  for (let i = 0; i < minLen; i += 1) {
    const lRun = leftRuns[i];
    const rRun = rightRuns[i];
    const lIsDigit = isAsciiDigit(lRun[0]);
    const rIsDigit = isAsciiDigit(rRun[0]);

    if (lIsDigit && rIsDigit) {
      const lTrimmed = lRun.replace(/^0+/, '');
      const rTrimmed = rRun.replace(/^0+/, '');
      if (lTrimmed.length !== rTrimmed.length) {
        return lTrimmed.length - rTrimmed.length;
      }
      if (lTrimmed !== rTrimmed) {
        return lTrimmed < rTrimmed ? -1 : 1;
      }
      if (lRun.length !== rRun.length) {
        return lRun.length - rRun.length;
      }
    } else {
      const lUpper = lRun.toUpperCase();
      const rUpper = rRun.toUpperCase();
      if (lUpper !== rUpper) {
        return lUpper < rUpper ? -1 : 1;
      }
    }
  }

  return leftRuns.length - rightRuns.length;
}

/**
 * Builds a material code comparator honoring Longest-Prefix Match across active rules.
 * Unmatched material codes follow matched rules; non-material or blank codes stay at the bottom
 * preserving their relative order.
 */
export function createMaterialSortComparator(
  rules: readonly MaterialSortOrderRule[],
): (
  aCode?: string | null,
  bCode?: string | null,
  aNonMaterial?: boolean,
  bNonMaterial?: boolean,
) => number {
  const activeSorted = rules
    .map(rule => ({
      normalizedPrefix: normalizeSortPrefix(rule.prefix),
      sortOrder: rule.sortOrder,
      isActive: rule.isActive,
    }))
    .filter(rule => rule.isActive && rule.normalizedPrefix.length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const ranked: CompiledSortRule[] = activeSorted.map((rule, idx) => ({
    normalizedPrefix: rule.normalizedPrefix,
    rank: idx,
  }));

  const matchRules = [...ranked].sort(
    (a, b) => b.normalizedPrefix.length - a.normalizedPrefix.length || a.rank - b.rank,
  );

  const resolveRank = (code?: string | null, isNonMaterial?: boolean): number => {
    if (isNonMaterial) return Number.MAX_SAFE_INTEGER;
    const normalizedCode = normalizeSortPrefix(code ?? '');
    if (normalizedCode.length === 0) return Number.MAX_SAFE_INTEGER;

    for (const rule of matchRules) {
      if (normalizedCode.startsWith(rule.normalizedPrefix)) {
        return rule.rank;
      }
    }
    return Number.MAX_SAFE_INTEGER - 1;
  };

  return (aCode, bCode, aNonMaterial = false, bNonMaterial = false) => {
    const rankA = resolveRank(aCode, aNonMaterial);
    const rankB = resolveRank(bCode, bNonMaterial);

    if (rankA !== rankB) {
      return rankA < rankB ? -1 : 1;
    }

    if (rankA === Number.MAX_SAFE_INTEGER) {
      return 0;
    }

    return compareNaturalCode(aCode, bCode);
  };
}

/** Stable sort preserving relative order of non-material rows. */
export function sortByMaterialOrder<T>(
  items: readonly T[],
  rules: readonly MaterialSortOrderRule[],
  getCode: (item: T) => string | null | undefined,
  isNonMaterial?: (item: T) => boolean,
): T[] {
  if (items.length <= 1) return [...items];

  const comparator = createMaterialSortComparator(rules);
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const cmp = comparator(
        getCode(a.item),
        getCode(b.item),
        isNonMaterial?.(a.item) ?? false,
        isNonMaterial?.(b.item) ?? false,
      );
      return cmp !== 0 ? cmp : a.index - b.index;
    })
    .map(entry => entry.item);
}
