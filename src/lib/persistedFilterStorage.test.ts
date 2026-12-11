import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPersistedFilter,
  readPersistedFilter,
  writePersistedFilter,
} from './persistedFilterStorage';

describe('persistedFilterStorage', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('writes, reads, and clears JSON filter state', () => {
    const key = 'test.filters.v1';
    expect(readPersistedFilter<{ search: string }>(key)).toBeNull();

    writePersistedFilter(key, { search: 'thep', page: 2 });
    expect(readPersistedFilter<{ search: string; page: number }>(key)).toEqual({
      search: 'thep',
      page: 2,
    });

    clearPersistedFilter(key);
    expect(readPersistedFilter<{ search: string }>(key)).toBeNull();
  });

  it('returns null and does not throw when sessionStorage is unavailable or throws', () => {
    const key = 'test.filters.err.v1';
    const original = window.sessionStorage;
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });

    expect(() => writePersistedFilter(key, { a: 1 })).not.toThrow();
    expect(readPersistedFilter(key)).toBeNull();
    expect(() => clearPersistedFilter(key)).not.toThrow();

    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      value: original,
    });
  });

  it('returns null when stored JSON is malformed or not a plain object', () => {
    const key = 'test.filters.bad.v1';
    window.sessionStorage.setItem(key, '{bad-json');
    expect(readPersistedFilter(key)).toBeNull();

    window.sessionStorage.setItem(key, '["array"]');
    expect(readPersistedFilter(key)).toBeNull();
  });
});
