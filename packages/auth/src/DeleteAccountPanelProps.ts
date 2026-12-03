import type { ReactNode } from 'react';
import type { AuthSession } from './AuthSession.js';

export interface DeleteAccountPanelProps {
  appName: string;
  onDelete: (session: AuthSession) => Promise<void>;
  appDataSummary?: ReactNode;
  logo?: ReactNode;
  fullScreen?: boolean;
  onDeleted?: () => void;
}
