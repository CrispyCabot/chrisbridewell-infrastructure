import { useId, useState } from 'react';
import type { PasswordFieldProps } from './PasswordFieldProps.js';

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M4 4l16 16" />}
    </svg>
  );
}

export function PasswordField({ label, value, onChange, autoComplete, hint, aside }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="cba-field">
      <div className="cba-field__label-row">
        <label className="cba-field__label" htmlFor={id}>
          {label}
        </label>
        {aside}
      </div>
      <div className="cba-field__control">
        <input
          id={id}
          className="cba-input cba-input--with-toggle"
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-describedby={hint === undefined ? undefined : `${id}-hint`}
          required
        />
        <button
          type="button"
          className="cba-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          <EyeIcon crossed={visible} />
        </button>
      </div>
      {hint !== undefined && (
        <p id={`${id}-hint`} className="cba-field__hint">
          {hint}
        </p>
      )}
    </div>
  );
}
