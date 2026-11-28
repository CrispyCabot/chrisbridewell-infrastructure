import type { ReactNode } from 'react';
import type { AuthConfig } from './AuthConfig.js';

export interface CognitoAuthProviderProps {
  config: AuthConfig;
  children: ReactNode;
}
