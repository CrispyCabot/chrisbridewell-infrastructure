import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { authorize } from './auth.js';
import { refreshSnapshot } from './refresh.js';
import { loadSnapshot } from './store.js';

const MANUAL_REFRESH_GAP_MS = 60 * 60 * 1000;

function json(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

function isHttp(event: unknown): event is APIGatewayProxyEventV2 {
  return typeof event === 'object' && event !== null && 'routeKey' in event;
}

async function handleHttp(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const auth = await authorize(event.headers.authorization);
  if (auth === 'unauthorized') return json(401, { error: 'unauthorized' });
  if (auth === 'forbidden') return json(403, { error: 'Admins only' });

  const snapshot = await loadSnapshot();
  if (event.routeKey === 'GET /costs') {
    return snapshot === null ? json(404, { error: 'No cost data collected yet' }) : json(200, snapshot);
  }

  if (event.routeKey === 'POST /costs/refresh') {
    if (snapshot === null) return json(404, { error: 'No cost data collected yet' });
    // Each Cost Explorer request is billed, so manual refreshes are spaced out.
    if (Date.now() - Date.parse(snapshot.generatedAt) < MANUAL_REFRESH_GAP_MS) {
      return json(200, snapshot);
    }
    return json(200, await refreshSnapshot(false));
  }

  return json(404, { error: 'not found' });
}

export async function handler(event: unknown): Promise<APIGatewayProxyStructuredResultV2 | void> {
  if (isHttp(event)) return handleHttp(event);
  await refreshSnapshot(true);
}
