import { useContext } from 'react';
import type { LinkProps } from './LinkProps.js';
import { LinkOpenerContext } from './linkOpener.js';

export function ExternalLink({ href, children }: LinkProps) {
  const open = useContext(LinkOpenerContext);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        if (open === undefined) return;
        e.preventDefault();
        open(href);
      }}
    >
      {children}
    </a>
  );
}
