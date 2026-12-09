import { api } from '../../api/client.js';

export const individualPlansQuery = {
  queryKey: ['individual-plans'],
  queryFn: async () => (await api.get('/plans')).data,
};
