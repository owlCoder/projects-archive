import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useContext } from 'react';
import { ActorContext } from '../auth/ActorContext';
import { NotifyContext } from '../ui/NotifyContext';
import { request } from './client';

export function useApi<T>(path: string | undefined) {
  const actor = useContext(ActorContext);
  return useQuery({
    queryKey: [actor, path],
    queryFn: () => request<T>(path!, actor),
    enabled: !!path,
    retry: false,
  });
}

export function useCommand() {
  const actor = useContext(ActorContext);
  const cache = useQueryClient();
  const notify = useContext(NotifyContext);
  return async <T>(path: string, method = 'POST', body?: unknown) => {
    notify?.('');
    const result = await request<T>(path, actor, method, body);
    await cache.invalidateQueries();
    notify?.(method === 'GET' ? 'Predlozi su izračunati.' : 'Promena je sačuvana.');
    return result;
  };
}
