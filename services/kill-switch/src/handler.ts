import type { SNSEvent } from 'aws-lambda';
import { discover } from './discover.js';
import { readConcurrency, restoreFunction, stopFunction } from './functions.js';
import type { KillSwitchAction } from './KillSwitchAction.js';
import type { KillSwitchResult } from './KillSwitchResult.js';
import type { KillSwitchState } from './KillSwitchState.js';
import { notify } from './notify.js';
import type { SavedStage } from './SavedStage.js';
import { readStages, restoreStage, stageId, stopStage } from './stages.js';
import { clearState, loadState, saveState } from './state.js';

type KillSwitchEvent = Partial<SNSEvent> & { action?: KillSwitchAction; reason?: string };

const ACTIONS: KillSwitchAction[] = ['trip', 'restore', 'status'];
const RESTORE_HINT = 'Turn everything back on from GitHub: CrispyCabot/chrisbridewell-infrastructure, Actions, "Kill switch", Run workflow with action "restore".';

function config(): { tagKey: string; excludedProjects: string[] } {
  return {
    tagKey: process.env.TAG_KEY ?? 'project',
    excludedProjects: (process.env.EXCLUDED_PROJECTS ?? '').split(',').filter(Boolean),
  };
}

function isGone(err: unknown): boolean {
  const name = (err as { name?: string }).name;
  return name === 'ResourceNotFoundException' || name === 'NotFoundException';
}

async function attempt(label: string, failures: string[], work: () => Promise<void>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch (err) {
    if (isGone(err)) return true;
    failures.push(`${label}: ${(err as Error).message}`);
    return false;
  }
}

async function captureState(reason: string, existing: KillSwitchState | null): Promise<KillSwitchState> {
  const { tagKey, excludedProjects } = config();
  const { functionNames, apiIds } = await discover(tagKey, excludedProjects);

  const functions: Record<string, number | null> = {};
  for (const name of functionNames) {
    if (existing && name in existing.functions) continue;
    functions[name] = await readConcurrency(name);
  }

  const savedStageIds = new Set((existing?.stages ?? []).map(stageId));
  const stages: SavedStage[] = [];
  for (const apiId of apiIds) {
    stages.push(...(await readStages(apiId)).filter((stage) => !savedStageIds.has(stageId(stage))));
  }

  return {
    trippedAt: existing?.trippedAt ?? new Date().toISOString(),
    reason: existing?.reason ?? reason,
    functions: { ...functions, ...existing?.functions },
    stages: [...(existing?.stages ?? []), ...stages],
  };
}

async function trip(reason: string): Promise<KillSwitchResult> {
  let existing = await loadState();
  let state = await captureState(reason, existing);

  // Settings are saved before anything is stopped, so a second concurrent trip
  // finds the saved originals instead of recording the zeroed values.
  if (!existing && !(await saveState(state, false))) {
    existing = await loadState();
    state = await captureState(reason, existing);
  }
  if (existing) await saveState(state, true);

  const failures: string[] = [];
  for (const name of Object.keys(state.functions)) {
    await attempt(`function ${name}`, failures, () => stopFunction(name));
  }
  for (const stage of state.stages) {
    await attempt(`API stage ${stageId(stage)}`, failures, () => stopStage(stage));
  }

  const result: KillSwitchResult = {
    action: 'trip',
    tripped: true,
    functions: Object.keys(state.functions),
    stages: state.stages.map(stageId),
    failures,
    state,
  };
  await notify('Cost kill switch tripped: app APIs are off', [
    `Reason: ${reason}`,
    '',
    `Stopped Lambda functions (reserved concurrency 0): ${result.functions.join(', ') || 'none'}`,
    `Throttled API stages (0 requests per second): ${result.stages.join(', ') || 'none'}`,
    ...(failures.length ? ['', 'Could not change:', ...failures] : []),
    '',
    'Websites still load; anything that calls an app API fails until restored.',
    RESTORE_HINT,
  ]);
  return result;
}

async function restore(): Promise<KillSwitchResult> {
  const state = await loadState();
  if (!state) return { action: 'restore', tripped: false, functions: [], stages: [], failures: [], state: null };

  const failures: string[] = [];
  const remainingFunctions: Record<string, number | null> = {};
  for (const [name, concurrency] of Object.entries(state.functions)) {
    const ok = await attempt(`function ${name}`, failures, () => restoreFunction(name, concurrency));
    if (!ok) remainingFunctions[name] = concurrency;
  }
  const remainingStages: SavedStage[] = [];
  for (const stage of state.stages) {
    const ok = await attempt(`API stage ${stageId(stage)}`, failures, () => restoreStage(stage));
    if (!ok) remainingStages.push(stage);
  }

  const remaining: KillSwitchState = { ...state, functions: remainingFunctions, stages: remainingStages };
  if (failures.length) await saveState(remaining, true);
  else await clearState();

  await notify(
    failures.length ? 'Cost kill switch: restore incomplete' : 'Cost kill switch restored: app APIs are back on',
    [
      `Restored Lambda functions: ${Object.keys(state.functions).filter((name) => !(name in remainingFunctions)).join(', ') || 'none'}`,
      `Restored API stages: ${state.stages.filter((stage) => !remainingStages.includes(stage)).map(stageId).join(', ') || 'none'}`,
      ...(failures.length ? ['', 'Still off (run restore again):', ...failures] : []),
    ],
  );
  return {
    action: 'restore',
    tripped: failures.length > 0,
    functions: Object.keys(state.functions),
    stages: state.stages.map(stageId),
    failures,
    state: failures.length ? remaining : null,
  };
}

async function status(): Promise<KillSwitchResult> {
  const state = await loadState();
  const { tagKey, excludedProjects } = config();
  const { functionNames, apiIds } = await discover(tagKey, excludedProjects);
  return { action: 'status', tripped: state !== null, functions: functionNames, stages: apiIds, failures: [], state };
}

export async function handler(event: KillSwitchEvent): Promise<KillSwitchResult> {
  const sns = event.Records?.[0]?.Sns;
  if (sns) return trip(sns.Subject ?? 'SNS notification');

  const action = event.action ?? 'status';
  if (!ACTIONS.includes(action)) throw new Error(`Unknown action "${action}"; use ${ACTIONS.join(', ')}`);
  if (action === 'trip') return trip(event.reason ?? 'Tripped by hand');
  if (action === 'restore') return restore();
  return status();
}
