import {
  DeleteParameterCommand,
  GetParameterCommand,
  ParameterAlreadyExists,
  ParameterNotFound,
  PutParameterCommand,
  SSMClient,
} from '@aws-sdk/client-ssm';
import type { KillSwitchState } from './KillSwitchState.js';

const ssm = new SSMClient({});

function parameterName(): string {
  const name = process.env.STATE_PARAMETER;
  if (!name) throw new Error('STATE_PARAMETER is not set');
  return name;
}

export async function loadState(): Promise<KillSwitchState | null> {
  try {
    const result = await ssm.send(new GetParameterCommand({ Name: parameterName() }));
    return JSON.parse(result.Parameter!.Value!) as KillSwitchState;
  } catch (err) {
    if (err instanceof ParameterNotFound) return null;
    throw err;
  }
}

/** Returns false when another run created the state first. */
export async function saveState(state: KillSwitchState, overwrite: boolean): Promise<boolean> {
  try {
    await ssm.send(
      new PutParameterCommand({
        Name: parameterName(),
        Value: JSON.stringify(state),
        Type: 'String',
        Tier: 'Intelligent-Tiering',
        Overwrite: overwrite,
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof ParameterAlreadyExists) return false;
    throw err;
  }
}

export async function clearState(): Promise<void> {
  try {
    await ssm.send(new DeleteParameterCommand({ Name: parameterName() }));
  } catch (err) {
    if (!(err instanceof ParameterNotFound)) throw err;
  }
}
