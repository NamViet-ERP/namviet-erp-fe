import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from './apiClient';

/** Shared TanStack Query client with sensible defaults and global 404/409 cache recovery. */
export const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: error => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        void queryClient.invalidateQueries({ refetchType: 'active' });
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: (failureCount, error) => {
        // Không retry các lỗi 4xx phía client (401, 403, 404, 422, v.v.)
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: true,
    },
  },
});
