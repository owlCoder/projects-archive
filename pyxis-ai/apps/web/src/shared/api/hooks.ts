import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import type { ActorDto } from './contracts';
import { request } from './client';

export const ActorContext = createContext('infra-admin');

export const NotifyContext = createContext<((message: string) => void) | undefined>(undefined);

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

export function usePermissions() {
  const { data } = useApi<ActorDto>('/api/me');
  return data?.permissions ?? [];
}
