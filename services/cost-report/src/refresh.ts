import { fetchDaily, fetchForecast, fetchTopUsage } from './costExplorer.js';
import type { CostSnapshot } from './CostSnapshot.js';
import type { DailyCosts } from './DailyCosts.js';
import { addDays, isoDate, startOfMonth, todayUtc } from './dates.js';
import { loadSnapshot, saveSnapshot } from './store.js';

const SNAPSHOT_VERSION = 2;
const HISTORY_MONTHS = 12;
const RESYNC_DAYS = 7;
const FULL_SYNC_EVERY_DAYS = 7;
const USAGE_DAYS = 30;
const TOP_USAGE_LIMIT = 25;

function needsFullSync(previous: CostSnapshot, today: Date): boolean {
  return previous.fullSyncedAt <= isoDate(addDays(today, -FULL_SYNC_EVERY_DAYS));
}

/**
 * Costs keep settling for a few days, so every run re-reads the last week. A weekly
 * full re-read picks up tag backfills, credits and refunds on older days.
 */
export async function refreshSnapshot(allowFull: boolean): Promise<CostSnapshot> {
  const tagKey = process.env.TAG_KEY || 'project';
  const today = todayUtc();
  const end = isoDate(addDays(today, 1));
  const historyStart = isoDate(startOfMonth(today, -HISTORY_MONTHS));

  const previous = await loadSnapshot();
  const stale = previous === null || previous.version !== SNAPSHOT_VERSION || previous.tagKey !== tagKey;
  const full = stale || (allowFull && needsFullSync(previous, today));
  const windowStart = full ? historyStart : isoDate(addDays(today, -RESYNC_DAYS));

  const fresh = await fetchDaily(tagKey, windowStart, end);
  const daily: DailyCosts = {};
  const kept = !full && previous !== null ? previous.daily : {};
  for (const [date, costs] of Object.entries(kept)) {
    if (date >= historyStart && date < windowStart) daily[date] = costs;
  }
  Object.assign(daily, fresh);

  const usageStart = isoDate(addDays(today, -USAGE_DAYS));
  const [topUsage, forecast] = await Promise.all([
    fetchTopUsage(tagKey, usageStart, end, TOP_USAGE_LIMIT),
    fetchForecast(isoDate(today), isoDate(startOfMonth(today, 2))),
  ]);

  const now = new Date().toISOString();
  const snapshot: CostSnapshot = {
    version: SNAPSHOT_VERSION,
    generatedAt: now,
    fullSyncedAt: !full && previous !== null ? previous.fullSyncedAt : isoDate(today),
    currency: 'USD',
    tagKey,
    start: historyStart,
    end,
    daily,
    usageStart,
    usageEnd: end,
    topUsage,
    forecast,
  };
  await saveSnapshot(snapshot);
  return snapshot;
}
