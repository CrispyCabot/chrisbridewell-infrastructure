import type { ReactNode } from 'react';
import type { AgentClientId } from './AgentClientId.js';

export interface AgentConnectPanelProps {
  appName: string;
  serverUrl: string;
  serverName?: string;
  clients?: AgentClientId[];
  initialClient?: AgentClientId;
  heading?: ReactNode;
  intro?: ReactNode;
  footer?: ReactNode;
  openLink?: (url: string) => void;
}
