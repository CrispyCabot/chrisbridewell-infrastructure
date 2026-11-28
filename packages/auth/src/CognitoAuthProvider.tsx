import { signOut as amplifySignOut } from 'aws-amplify/auth';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import { Hub } from 'aws-amplify/utils';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthContextValue } from './AuthContextValue.js';
import type { AuthSession } from './AuthSession.js';
import type { AuthStatus } from './AuthStatus.js';
import type { CognitoAuthProviderProps } from './CognitoAuthProviderProps.js';
import { configureAuth } from './configureAuth.js';
import { loadSession } from './loadSession.js';
import { migrateHostedUiSession } from './migrateHostedUiSession.js';

const REFRESH_LEAD_MS = 2 * 60_000;

const AuthContext = createContext<AuthContextValue | null>(null);

export function CognitoAuthProvider({ config, children }: CognitoAuthProviderProps) {
  configureAuth(config);

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const ready = useRef<Promise<void> | null>(null);

  const apply = useCallback((next: AuthSession | null) => {
    sessionRef.current = next;
    setSession(next);
    setStatus(next === null ? 'signed-out' : 'signed-in');
  }, []);

  const load = useCallback(
    async (forceRefresh = false) => {
      ready.current ??= migrateHostedUiSession(config.userPoolClientId);
      await ready.current;
      try {
        apply(await loadSession(forceRefresh));
      } catch (err) {
        console.error('could not restore the session', err);
        const current = sessionRef.current;
        apply(current !== null && current.expiresAt > Date.now() ? current : null);
      }
    },
    [apply, config.userPoolClientId],
  );

  const refreshIfStale = useCallback(() => {
    const current = sessionRef.current;
    void load(current !== null && current.expiresAt - Date.now() < REFRESH_LEAD_MS);
  }, [load]);

  useEffect(() => {
    void load();

    const stopHub = Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'signedIn' || payload.event === 'signedOut') void load();
    });
    function onVisible() {
      if (document.visibilityState === 'visible') refreshIfStale();
    }
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refreshIfStale);

    return () => {
      stopHub();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refreshIfStale);
    };
  }, [load, refreshIfStale]);

  useEffect(() => {
    if (session === null) return;
    const delay = Math.max(session.expiresAt - Date.now() - REFRESH_LEAD_MS, 5_000);
    const timer = window.setTimeout(() => void load(true), delay);
    return () => window.clearTimeout(timer);
  }, [session, load]);

  const signOut = useCallback(async () => {
    try {
      await amplifySignOut();
    } catch (err) {
      console.error('sign-out did not reach Cognito; clearing the local session', err);
      await cognitoUserPoolsTokenProvider.tokenOrchestrator.clearTokens();
    }
    apply(null);
  }, [apply]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, signOut, refresh: () => load(true) }),
    [status, session, signOut, load],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useCognitoAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (ctx === null) throw new Error('useCognitoAuth must be used inside CognitoAuthProvider');
  return ctx;
}
