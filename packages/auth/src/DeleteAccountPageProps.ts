import type { ReactNode } from 'react';
import type { AuthSession } from './AuthSession.js';

export interface DeleteAccountPageProps {
  appName: string;
  onDelete: (session: AuthSession) => Promise<void>;
  appDataSummary?: ReactNode;
  logo?: ReactNode;
  footer?: ReactNode;
}
