import type { AgentClientId } from './AgentClientId.js';
import type { AgentConnectContext } from './AgentConnectContext.js';
import type { AgentStep } from './AgentStep.js';

export interface AgentClient {
  id: AgentClientId;
  name: string;
  where: string;
  requirement?: string;
  steps: (ctx: AgentConnectContext) => AgentStep[];
}
