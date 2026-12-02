import type { KillSwitchAction } from './KillSwitchAction.js';
import type { KillSwitchState } from './KillSwitchState.js';

export interface KillSwitchResult {
  readonly action: KillSwitchAction;
  readonly tripped: boolean;
  readonly functions: string[];
  readonly stages: string[];
  readonly failures: string[];
  readonly state: KillSwitchState | null;
}
