export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: { ...(init?.body ? { 'content-type': 'application/json' } : {}), ...init?.headers }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { message?: string } } | null;
    throw new ApiError(response.status, body?.error?.message ?? (response.status === 401 ? 'Administratorska sesija je istekla. Prijavite se ponovo.' : 'Zahtev nije moguće izvršiti. Pokušajte ponovo.'));
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}
