import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  GetCostForecastCommand,
  type Expression,
  type GetCostAndUsageCommandInput,
  type MetricValue,
  type ResultByTime,
} from '@aws-sdk/client-cost-explorer';
import type { CostForecast } from './CostForecast.js';
import type { DailyCosts } from './DailyCosts.js';
import type { UsageLine } from './UsageLine.js';

const METRIC = 'UnblendedCost';
// Costs before credits and refunds, so each app shows what it actually uses.
const BEFORE_CREDITS: Expression = { Not: { Dimensions: { Key: 'RECORD_TYPE', Values: ['Credit', 'Refund'] } } };
const client = new CostExplorerClient({ region: 'us-east-1' });

async function fetchAll(input: GetCostAndUsageCommandInput): Promise<ResultByTime[]> {
  const results: ResultByTime[] = [];
  let token: string | undefined;
  do {
    const page = await client.send(new GetCostAndUsageCommand({ ...input, ...(token ? { NextPageToken: token } : {}) }));
    results.push(...(page.ResultsByTime ?? []));
    token = page.NextPageToken;
  } while (token);
  return results;
}

// Cost Explorer returns tag groups as "project$value", with "project$" for untagged costs.
function tagValue(key: string | undefined, tagKey: string): string {
  return (key ?? '').slice(tagKey.length + 1);
}

function amountOf(metrics: Record<string, MetricValue> | undefined): number {
  return Number(metrics?.[METRIC]?.Amount ?? 0);
}

export async function fetchDaily(tagKey: string, start: string, end: string): Promise<DailyCosts> {
  const results = await fetchAll({
    TimePeriod: { Start: start, End: end },
    Granularity: 'DAILY',
    Metrics: [METRIC],
    Filter: BEFORE_CREDITS,
    GroupBy: [
      { Type: 'TAG', Key: tagKey },
      { Type: 'DIMENSION', Key: 'SERVICE' },
    ],
  });

  // A day's groups can be split across pages, so merge rather than replace.
  const daily: DailyCosts = {};
  for (const result of results) {
    const date = result.TimePeriod?.Start;
    if (date === undefined) continue;
    const day = (daily[date] ??= {});
    for (const group of result.Groups ?? []) {
      const amount = amountOf(group.Metrics);
      if (amount === 0) continue;
      const project = tagValue(group.Keys?.[0], tagKey);
      const service = group.Keys?.[1] ?? 'Unknown';
      day[project] ??= {};
      day[project][service] = (day[project][service] ?? 0) + amount;
    }
  }
  return daily;
}

export async function fetchTopUsage(tagKey: string, start: string, end: string, limit: number): Promise<UsageLine[]> {
  const results = await fetchAll({
    TimePeriod: { Start: start, End: end },
    Granularity: 'MONTHLY',
    Metrics: [METRIC],
    Filter: BEFORE_CREDITS,
    GroupBy: [
      { Type: 'TAG', Key: tagKey },
      { Type: 'DIMENSION', Key: 'USAGE_TYPE' },
    ],
  });

  const totals = new Map<string, UsageLine>();
  for (const group of results.flatMap((r) => r.Groups ?? [])) {
    const project = tagValue(group.Keys?.[0], tagKey);
    const usageType = group.Keys?.[1] ?? 'Unknown';
    const key = `${project}\n${usageType}`;
    const line = totals.get(key) ?? { project, usageType, amount: 0 };
    line.amount += amountOf(group.Metrics);
    totals.set(key, line);
  }
  return [...totals.values()]
    .filter((line) => line.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

export async function fetchForecast(start: string, end: string): Promise<CostForecast | null> {
  try {
    const response = await client.send(
      new GetCostForecastCommand({
        TimePeriod: { Start: start, End: end },
        Granularity: 'MONTHLY',
        Metric: 'UNBLENDED_COST',
        Filter: BEFORE_CREDITS,
        PredictionIntervalLevel: 80,
      }),
    );
    const [rest, next] = response.ForecastResultsByTime ?? [];
    const value = (s: string | undefined) => Number(s ?? 0);
    return {
      restOfMonth: value(rest?.MeanValue),
      restOfMonthLow: value(rest?.PredictionIntervalLowerBound),
      restOfMonthHigh: value(rest?.PredictionIntervalUpperBound),
      nextMonth: value(next?.MeanValue),
      nextMonthLow: value(next?.PredictionIntervalLowerBound),
      nextMonthHigh: value(next?.PredictionIntervalUpperBound),
    };
  } catch (err) {
    // New or very quiet accounts lack the history Cost Explorer needs to forecast.
    console.warn('forecast unavailable', err);
    return null;
  }
}
