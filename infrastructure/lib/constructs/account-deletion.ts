import { Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import type { AccountDeletionConstructProps } from './AccountDeletionConstructProps.js';

export const ACCOUNT_DELETION_FUNCTION_NAME = 'account-deletion';
export const ACCOUNT_DELETION_RESERVED_CONCURRENCY = 2;
export const PURGERS_PATH = '/core/account-deletion/purgers';
export const PURGER_FUNCTION_SUFFIX = '-account-purge';

/**
 * Deletes a user from the shared pool once every app has purged their data. Apps
 * invoke it from their own API and register a purge Lambda under PURGERS_PATH.
 */
export class AccountDeletionConstruct extends Construct {
  constructor(scope: Construct, id: string, props: AccountDeletionConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'account-deletion');
    const { region, account } = Stack.of(this);

    const fn = new NodejsFunction(this, 'Fn', {
      functionName: ACCOUNT_DELETION_FUNCTION_NAME,
      entry: fileURLToPath(new URL('../../../services/account-deletion/src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(25),
      reservedConcurrentExecutions: ACCOUNT_DELETION_RESERVED_CONCURRENCY,
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        logGroupName: `/aws/lambda/${ACCOUNT_DELETION_FUNCTION_NAME}`,
        retention: logs.RetentionDays.ONE_YEAR,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        USER_POOL_ID: props.userPool.userPoolId,
        PURGERS_PATH,
        NODE_OPTIONS: '--enable-source-maps',
      },
      bundling: { minify: true, sourceMap: true },
    });
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['cognito-idp:ListUsers', 'cognito-idp:AdminDeleteUser'],
        resources: [props.userPool.userPoolArn],
      }),
    );
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParametersByPath'],
        resources: [`arn:aws:ssm:${region}:${account}:parameter${PURGERS_PATH}`],
      }),
    );
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['lambda:InvokeFunction'],
        resources: [`arn:aws:lambda:${region}:${account}:function:*${PURGER_FUNCTION_SUFFIX}`],
      }),
    );

    new ssm.StringParameter(this, 'FunctionNameParam', {
      parameterName: '/core/account-deletion/function-name',
      stringValue: fn.functionName,
      description: `Invoke with {"sub","requestedBy"} to delete a shared-pool account. Apps register purge Lambdas under ${PURGERS_PATH}/<app>.`,
    });
  }
}
