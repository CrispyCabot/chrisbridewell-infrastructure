import { decodeJWT } from 'aws-amplify/auth';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';

const OIDC_USER_KEY_PREFIX = 'oidc.user:';

function stringField(source: unknown, field: string): string | null {
  if (typeof source !== 'object' || source === null) return null;
  const value = (source as Record<string, unknown>)[field];
  return typeof value === 'string' && value !== '' ? value : null;
}

async function adopt(oidcUser: unknown): Promise<void> {
  const accessToken = stringField(oidcUser, 'access_token');
  const idToken = stringField(oidcUser, 'id_token');
  const refreshToken = stringField(oidcUser, 'refresh_token');
  if (accessToken === null || idToken === null || refreshToken === null) return;

  const access = decodeJWT(accessToken);
  const username = access.payload.username;
  if (typeof username !== 'string') return;

  await cognitoUserPoolsTokenProvider.tokenOrchestrator.setTokens({
    tokens: { accessToken: access, idToken: decodeJWT(idToken), refreshToken, clockDrift: 0, username },
  });
}

/**
 * Moves a session signed in through the Cognito hosted UI (stored by
 * oidc-client-ts) into this library's store, so switching screens signs nobody out.
 */
export async function migrateHostedUiSession(userPoolClientId: string): Promise<void> {
  let storage: Storage;
  try {
    storage = window.localStorage;
  } catch {
    return;
  }

  const keys = Object.keys(storage).filter((key) => key.startsWith(OIDC_USER_KEY_PREFIX) && key.endsWith(`:${userPoolClientId}`));
  if (keys.length === 0) return;

  const existing = await cognitoUserPoolsTokenProvider.authTokenStore.loadTokens();
  for (const key of keys) {
    const raw = storage.getItem(key);
    storage.removeItem(key);
    if (existing !== null || raw === null) continue;
    try {
      await adopt(JSON.parse(raw));
    } catch (err) {
      console.error('could not carry over the hosted UI session', err);
    }
  }
}
