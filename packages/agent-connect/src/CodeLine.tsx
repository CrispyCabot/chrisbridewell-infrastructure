import type { CodeLineProps } from './CodeLineProps.js';
import { CopyButton } from './CopyButton.js';

export function CodeLine({ code }: CodeLineProps) {
  return (
    <div className="agc-code">
      <pre className="agc-code__text">
        <code>{code}</code>
      </pre>
      <CopyButton text={code} />
    </div>
  );
}
