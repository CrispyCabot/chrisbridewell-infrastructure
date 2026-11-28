import { fetchAuthSession } from 'aws-amplify/auth';
import type { AuthSession } from './AuthSession.js';

export async function loadSession(forceRefresh: boolean): Promise<AuthSession | null> {
  const { tokens } = await fetchAuthSession({ forceRefresh });
  if (tokens?.idToken === undefined) return null;

  const id = tokens.idToken.payload;
  const access = tokens.accessToken.payload;
  return {
    idToken: tokens.idToken.toString(),
    accessToken: tokens.accessToken.toString(),
    sub: String(id.sub),
    email: typeof id.email === 'string' ? id.email : null,
    expiresAt: Math.min(id.exp ?? 0, access.exp ?? 0) * 1000,
  };
}
