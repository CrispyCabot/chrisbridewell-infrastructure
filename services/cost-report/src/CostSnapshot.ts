import type { CostForecast } from './CostForecast.js';
import type { DailyCosts } from './DailyCosts.js';
import type { UsageLine } from './UsageLine.js';

export interface CostSnapshot {
  version: number;
  generatedAt: string;
  fullSyncedAt: string;
  currency: string;
  tagKey: string;
  start: string;
  end: string;
  daily: DailyCosts;
  usageStart: string;
  usageEnd: string;
  topUsage: UsageLine[];
  forecast: CostForecast | null;
}
