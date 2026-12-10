import type { ReactNode } from 'react';
import type { AgentClientId } from './AgentClientId.js';

export interface AgentConnectPanelProps {
  appName: string;
  serverUrl: string;
  serverName?: string | undefined;
  clients?: AgentClientId[] | undefined;
  initialClient?: AgentClientId | undefined;
  heading?: ReactNode;
  intro?: ReactNode;
  footer?: ReactNode;
  openLink?: ((url: string) => void) | undefined;
}
