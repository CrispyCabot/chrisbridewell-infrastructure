import { useId } from 'react';
import type { TextFieldProps } from './TextFieldProps.js';

export function TextField({ label, value, onChange, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="cba-field">
      <label className="cba-field__label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="cba-input" value={value} onChange={(e) => onChange(e.target.value)} required {...input} />
    </div>
  );
}
