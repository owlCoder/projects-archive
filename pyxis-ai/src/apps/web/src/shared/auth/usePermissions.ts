import type { ActorDto } from '../api/contracts';
import { useApi } from '../api/hooks';

export function usePermissions() {
  const { data } = useApi<ActorDto>('/api/me');
  return data?.permissions ?? [];
}
