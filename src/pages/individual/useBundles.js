import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth/useAuth.js';
import { publicStore } from './public-store.js';

export function useBundles(path) {
  const guest = useAuth().status === 'anonymous';
  const query = useQuery({
    queryKey: guest ? ['public-store'] : ['bundles', path],
    queryFn: async () =>
      guest
        ? publicStore((await api.get('/catalog', { auth: false })).data)
        : (await api.get('/bundles' + path)).data,
    staleTime: 0,
  });
  if (!guest) return query;
  const data = path ? query.data?.bundles.find((b) => b.id === path.slice(1)) : query.data?.bundles;
  return {
    ...query,
    guest,
    data,
    mocks: query.data?.mocks,
    error: query.error ?? (query.data && !data ? new Error('This bundle is not available.') : null),
  };
}
