import {
  ApiGatewayV2Client,
  GetStagesCommand,
  UpdateStageCommand,
  type RouteSettings,
  type Stage,
} from '@aws-sdk/client-apigatewayv2';
import type { SavedStage } from './SavedStage.js';
import type { Throttle } from './Throttle.js';

const apigateway = new ApiGatewayV2Client({});
const STOPPED: Throttle = { rateLimit: 0, burstLimit: 0 };

// A stage with no throttle runs at the account default, and UpdateStage cannot unset
// a limit once set, so restoring an unset limit writes the account default instead.
const ACCOUNT_DEFAULT: Required<Throttle> = { rateLimit: 10_000, burstLimit: 5_000 };

export function stageId(stage: Pick<SavedStage, 'apiId' | 'stageName'>): string {
  return `${stage.apiId}/${stage.stageName}`;
}

function throttleOf(settings: RouteSettings | undefined): Throttle {
  return {
    ...(settings?.ThrottlingRateLimit !== undefined ? { rateLimit: settings.ThrottlingRateLimit } : {}),
    ...(settings?.ThrottlingBurstLimit !== undefined ? { burstLimit: settings.ThrottlingBurstLimit } : {}),
  };
}

function settingsOf(throttle: Throttle): RouteSettings {
  return {
    ThrottlingRateLimit: throttle.rateLimit ?? ACCOUNT_DEFAULT.rateLimit,
    ThrottlingBurstLimit: throttle.burstLimit ?? ACCOUNT_DEFAULT.burstLimit,
  };
}

export async function readStages(apiId: string): Promise<SavedStage[]> {
  const stages: Stage[] = [];
  let token: string | undefined;
  do {
    const page = await apigateway.send(new GetStagesCommand({ ApiId: apiId, ...(token ? { NextToken: token } : {}) }));
    stages.push(...(page.Items ?? []));
    token = page.NextToken;
  } while (token);

  return stages.map((stage) => ({
    apiId,
    stageName: stage.StageName!,
    defaultThrottle: throttleOf(stage.DefaultRouteSettings),
    routeThrottles: Object.fromEntries(
      Object.entries(stage.RouteSettings ?? {}).map(([routeKey, settings]) => [routeKey, throttleOf(settings)]),
    ),
  }));
}

async function applyThrottles(stage: SavedStage, throttleFor: (saved: Throttle) => Throttle): Promise<void> {
  await apigateway.send(
    new UpdateStageCommand({
      ApiId: stage.apiId,
      StageName: stage.stageName,
      DefaultRouteSettings: settingsOf(throttleFor(stage.defaultThrottle)),
      RouteSettings: Object.fromEntries(
        Object.entries(stage.routeThrottles).map(([routeKey, saved]) => [routeKey, settingsOf(throttleFor(saved))]),
      ),
    }),
  );
}

export function stopStage(stage: SavedStage): Promise<void> {
  return applyThrottles(stage, () => STOPPED);
}

export function restoreStage(stage: SavedStage): Promise<void> {
  return applyThrottles(stage, (saved) => saved);
}
