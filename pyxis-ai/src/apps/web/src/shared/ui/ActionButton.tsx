import { useState, type ReactNode } from 'react';
import { ErrorNotice } from './ErrorNotice';

export function ActionButton({
  children,
  action,
  confirm,
  disabled,
}: {
  children: ReactNode;
  action: () => Promise<unknown>;
  confirm?: string;
  disabled?: boolean;
}) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  return (
    <span className="action-button">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          setError(undefined);
          setBusy(true);
          try {
            await action();
          } catch (e) {
            setError(e);
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </button>
      <ErrorNotice error={error} />
    </span>
  );
}
