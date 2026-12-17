import { api } from '../../api/client.js';

export const bundleAdminQuery = {
  queryKey: ['bundle-admin'],
  queryFn: async () => (await api.get('/bundles')).data,
};
