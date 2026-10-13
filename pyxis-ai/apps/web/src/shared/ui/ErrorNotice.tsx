import { ApiError } from '../api/client';

export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  const detail = error instanceof Error ? error.message : 'Zahtev nije uspeo.';
  const code = error instanceof ApiError ? error.code : 'VALIDATION';
  return (
    <div role="alert" className="notice error">
      <strong>{code}</strong>
      <span>{detail}</span>
      {error instanceof ApiError && error.status === 409 && (
        <span>
          Podaci su promenjeni ili je prostor zauzet. Osvežite prikaz pre ponovnog pokušaja.
        </span>
      )}
      {retry && (
        <button type="button" onClick={retry}>
          Osveži prikaz
        </button>
      )}
    </div>
  );
}
