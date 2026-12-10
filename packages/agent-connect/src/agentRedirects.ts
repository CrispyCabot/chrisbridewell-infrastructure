const EXACT_REDIRECTS = new Set([
  'https://claude.ai/api/mcp/auth_callback',
  'https://claude.com/api/mcp/auth_callback',
  'https://chatgpt.com/connector_platform_oauth_redirect',
  'https://grok.com/connectors-oauth-exchange-code/',
  'https://grok.com/connectors-oauth-exchange-code',
  'https://www.cursor.com/agents/mcp/oauth/callback',
  'https://www.cursor.com/bot/mcp/oauth/callback',
  'cursor://anysphere.cursor-mcp/oauth/callback',
  'https://vscode.dev/redirect',
  'https://vscode.dev/redirect/',
]);

const HTTPS_PREFIXES: ReadonlyArray<readonly [host: string, pathPrefix: string]> = [
  ['chatgpt.com', '/connector/oauth/'],
  ['oauth-redirect.googleusercontent.com', '/r/'],
];

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isAllowedAgentRedirect(uri: string): boolean {
  if (EXACT_REDIRECTS.has(uri)) return true;
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '' || url.hash !== '') return false;
  if (url.protocol === 'http:') return LOOPBACK_HOSTS.has(url.hostname);
  if (url.protocol !== 'https:' || url.port !== '') return false;
  return HTTPS_PREFIXES.some(
    ([host, prefix]) => url.hostname === host && url.pathname.startsWith(prefix) && url.pathname.length > prefix.length,
  );
}

export function allowedAgentRedirects(uris: unknown): string[] {
  if (!Array.isArray(uris)) return [];
  return uris.filter((u): u is string => typeof u === 'string' && isAllowedAgentRedirect(u));
}
