import {
  DeleteFunctionConcurrencyCommand,
  GetFunctionConcurrencyCommand,
  LambdaClient,
  PutFunctionConcurrencyCommand,
} from '@aws-sdk/client-lambda';

const lambda = new LambdaClient({});

export async function readConcurrency(functionName: string): Promise<number | null> {
  const result = await lambda.send(new GetFunctionConcurrencyCommand({ FunctionName: functionName }));
  return result.ReservedConcurrentExecutions ?? null;
}

export async function stopFunction(functionName: string): Promise<void> {
  await lambda.send(new PutFunctionConcurrencyCommand({ FunctionName: functionName, ReservedConcurrentExecutions: 0 }));
}

export async function restoreFunction(functionName: string, concurrency: number | null): Promise<void> {
  if (concurrency === null) {
    await lambda.send(new DeleteFunctionConcurrencyCommand({ FunctionName: functionName }));
  } else {
    await lambda.send(
      new PutFunctionConcurrencyCommand({ FunctionName: functionName, ReservedConcurrentExecutions: concurrency }),
    );
  }
}
