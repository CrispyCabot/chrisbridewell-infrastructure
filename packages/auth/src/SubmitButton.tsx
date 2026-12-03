import type { ReactNode } from 'react';

export function SubmitButton({ busy, danger = false, children }: { busy: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button type="submit" className={danger ? 'cba-submit cba-submit--danger' : 'cba-submit'} disabled={busy} aria-busy={busy}>
      {busy && <span className="cba-spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}
