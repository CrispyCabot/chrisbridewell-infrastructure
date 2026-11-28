import type { AuthSession } from './AuthSession.js';
import type { AuthStatus } from './AuthStatus.js';

export interface AuthContextValue {
  status: AuthStatus;
  session: AuthSession | null;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}
