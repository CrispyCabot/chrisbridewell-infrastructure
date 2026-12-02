import type { Throttle } from './Throttle.js';

export interface SavedStage {
  readonly apiId: string;
  readonly stageName: string;
  readonly defaultThrottle: Throttle;
  readonly routeThrottles: Record<string, Throttle>;
}
