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
