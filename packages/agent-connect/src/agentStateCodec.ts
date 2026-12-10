import { isAllowedAgentRedirect } from './agentRedirects.js';
import type { AgentState } from './AgentState.js';

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const binary = atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

export function packAgentState(redirectUri: string, state?: string): string {
  return toBase64Url(JSON.stringify(state === undefined ? { r: redirectUri } : { r: redirectUri, s: state }));
}

export function unpackAgentState(packed: string | undefined): AgentState | null {
  if (packed === undefined || packed === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(packed));
  } catch {
    return null;
  }
  const { r, s } = (parsed ?? {}) as { r?: unknown; s?: unknown };
  if (typeof r !== 'string' || !isAllowedAgentRedirect(r)) return null;
  return typeof s === 'string' ? { redirectUri: r, state: s } : { redirectUri: r };
}

export function agentCallbackUrl(agent: AgentState, query: Record<string, string | undefined>, issuer: string): string {
  const target = new URL(agent.redirectUri);
  for (const key of ['code', 'error', 'error_description'] as const) {
    const value = query[key];
    if (value !== undefined) target.searchParams.set(key, value);
  }
  if (agent.state !== undefined) target.searchParams.set('state', agent.state);
  target.searchParams.set('iss', issuer);
  return target.toString();
}
