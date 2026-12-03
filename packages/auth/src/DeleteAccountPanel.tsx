import { useState, type FormEvent } from 'react';
import { rememberAccountDeleted } from './accountDeletedNotice.js';
import { useCognitoAuth } from './CognitoAuthProvider.js';
import type { DeleteAccountPanelProps } from './DeleteAccountPanelProps.js';
import { SubmitButton } from './SubmitButton.js';
import { TextField } from './TextField.js';

export function DeleteAccountPanel({
  appName,
  onDelete,
  appDataSummary,
  logo,
  fullScreen = false,
  onDeleted,
}: DeleteAccountPanelProps) {
  const { session, signOut } = useCognitoAuth();
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session === null) return null;
  const expected = session.email ?? 'DELETE';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (session === null) return;
    if (confirmation.trim().toLowerCase() !== expected.toLowerCase()) {
      setError(`Type ${expected} exactly to confirm.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDelete(session);
    } catch (err) {
      setError(err instanceof Error && err.message !== '' ? err.message : "Your account wasn't deleted. Try again.");
      setBusy(false);
      return;
    }
    rememberAccountDeleted();
    onDeleted?.();
    await signOut();
  }

  return (
    <div className={fullScreen ? 'cba-root cba-root--full' : 'cba-root cba-root--inline'}>
      <div className="cba-card">
        <div className="cba-brand">
          <span className="cba-brand__mark" aria-hidden="true">
            {logo ?? appName.charAt(0).toUpperCase()}
          </span>
          <span className="cba-brand__name">{appName}</span>
        </div>
        <h1 className="cba-title">Delete your account</h1>
        <p className="cba-subtitle">
          {session.email !== null ? `Signed in as ${session.email}. ` : ''}
          This account is your sign-in for every chrisbridewell.dev app. Deleting it removes your sign-in and your
          data in all of those apps, and it can't be undone.
        </p>
        {appDataSummary !== undefined && <div className="cba-details">{appDataSummary}</div>}
        {error !== null && (
          <p className="cba-banner cba-banner--error" role="alert">
            {error}
          </p>
        )}
        <form className="cba-form" onSubmit={(e) => void submit(e)}>
          <TextField
            label={`Type ${expected} to confirm`}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={confirmation}
            onChange={setConfirmation}
          />
          <SubmitButton busy={busy} danger>
            Delete my account
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
