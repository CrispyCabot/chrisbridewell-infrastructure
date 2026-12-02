import type { SavedStage } from './SavedStage.js';

export interface KillSwitchState {
  readonly trippedAt: string;
  readonly reason: string;
  /** Reserved concurrency before the trip; null means none was set. */
  readonly functions: Record<string, number | null>;
  readonly stages: SavedStage[];
}
