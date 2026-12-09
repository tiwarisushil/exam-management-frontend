import { useQuery } from '@tanstack/react-query';
import { mediaApi } from '../../api/endpoints.js';

/** Whether this server can accept uploads; the editor stays text-only if not. */
export function useMediaStatus() {
  return useQuery({
    queryKey: ['media', 'status'],
    queryFn: async () => (await mediaApi.status()).data,
    staleTime: 10 * 60_000,
  });
}
