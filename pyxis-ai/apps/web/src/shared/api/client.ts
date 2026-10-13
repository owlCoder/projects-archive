import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
export const ActorContext = createContext('infra-admin');
export const NotifyContext = createContext<((message: string) => void) | undefined>(undefined);
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  actor: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (__DEVELOPMENT_DEMO__) headers['X-Dev-Actor'] = actor;
  const response = await fetch(path.startsWith('/api/') ? path : `/api/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      errorCode?: string;
      detail?: string;
      title?: string;
    };
    throw new ApiError(
      response.status,
      problem.errorCode ?? `HTTP_${response.status}`,
      problem.detail ?? problem.title ?? 'Zahtev nije uspeo.',
    );
  }
  return response.json() as Promise<T>;
}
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
export function utc(value: string) {
  if (value.endsWith('Z')) return value;
  return `${value.length === 16 ? `${value}:00` : value}Z`;
}
export function n(values: Record<string, string>, key: string) {
  return Number(values[key]);
}
export function optionalNumber(values: Record<string, string>, key: string) {
  return values[key]?.trim() ? Number(values[key]) : null;
}

export function usePermissions() {
  const { data } =
    useApi<
      import('./contracts').AnonymousTypeOfGuidAndGuidAndIReadOnlySetOfstringAndIReadOnlySetOfstringAndboolean
    >('/api/me');
  return data?.permissions ?? [];
}
