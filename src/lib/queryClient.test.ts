import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './apiClient';
import { queryClient } from './queryClient';

describe('queryClient', () => {
  afterEach(() => {
    queryClient.clear();
    queryClient.getMutationCache().clear();
    vi.restoreAllMocks();
  });

  it('enables refetchOnWindowFocus by default', () => {
    expect(queryClient.getDefaultOptions().queries?.refetchOnWindowFocus).toBe(true);
  });

  it.each([404, 409])(
    'invalidates active queries when any mutation fails with ApiError %i',
    async status => {
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
      const mutation = queryClient.getMutationCache().build(queryClient, {
        mutationFn: async () => {
          throw new ApiError(`HTTP ${status}`, status);
        },
      });

      await expect(mutation.execute(undefined)).rejects.toThrow(ApiError);
      expect(invalidateSpy).toHaveBeenCalledTimes(1);
      expect(invalidateSpy).toHaveBeenCalledWith({ refetchType: 'active' });
    },
  );

  it.each([400, 422, 500])(
    'does not invalidate active queries when a mutation fails with ApiError %i',
    async status => {
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
      const mutation = queryClient.getMutationCache().build(queryClient, {
        mutationFn: async () => {
          throw new ApiError(`HTTP ${status}`, status);
        },
      });

      await expect(mutation.execute(undefined)).rejects.toThrow(ApiError);
      expect(invalidateSpy).not.toHaveBeenCalled();
    },
  );

  it('does not invalidate active queries for non-ApiError failures', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    const mutation = queryClient.getMutationCache().build(queryClient, {
      mutationFn: async () => {
        throw new Error('Network failure');
      },
    });

    await expect(mutation.execute(undefined)).rejects.toThrow('Network failure');
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
