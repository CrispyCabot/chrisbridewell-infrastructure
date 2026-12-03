import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { GetParametersByPathCommand, SSMClient } from '@aws-sdk/client-ssm';
import type { Purger } from './Purger.js';
import type { PurgeRequest } from './PurgeRequest.js';

const ssm = new SSMClient({});
const lambda = new LambdaClient({});

export async function listPurgers(path: string): Promise<Purger[]> {
  const purgers: Purger[] = [];
  let nextToken: string | undefined;
  do {
    const page = await ssm.send(new GetParametersByPathCommand({ Path: path, NextToken: nextToken }));
    for (const param of page.Parameters ?? []) {
      if (param.Name === undefined || param.Value === undefined) continue;
      purgers.push({ app: param.Name.slice(param.Name.lastIndexOf('/') + 1), functionName: param.Value });
    }
    nextToken = page.NextToken;
  } while (nextToken !== undefined);
  return purgers;
}

export async function runPurger(purger: Purger, request: PurgeRequest): Promise<void> {
  const result = await lambda.send(
    new InvokeCommand({
      FunctionName: purger.functionName,
      InvocationType: 'RequestResponse',
      Payload: new TextEncoder().encode(JSON.stringify(request)),
    }),
  );
  if (result.FunctionError !== undefined) {
    const detail = result.Payload === undefined ? '' : new TextDecoder().decode(result.Payload);
    throw new Error(`${result.FunctionError}: ${detail}`);
  }
}
