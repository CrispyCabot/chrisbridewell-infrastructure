import { Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib';
import * as budgets from 'aws-cdk-lib/aws-budgets';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import type { KillSwitchConstructProps } from './KillSwitchConstructProps.js';

export const KILL_SWITCH_FUNCTION_NAME = 'cost-kill-switch';
const STATE_PARAMETER = '/core/kill-switch/state';
export const KILL_SWITCH_RESERVED_CONCURRENCY = 2;

// Budgets notifies once per threshold per month, so the higher thresholds trip the
// switch again if it is restored while spend keeps climbing.
const BUDGET_THRESHOLDS = [100, 150, 200];

/**
 * Turns off every app's API when spend passes a hard limit: reserved concurrency 0 on
 * each tagged Lambda and a zero throttle on each tagged HTTP API stage. Websites stay up.
 */
export class KillSwitchConstruct extends Construct {
  constructor(scope: Construct, id: string, props: KillSwitchConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'kill-switch');
    const { region, account } = Stack.of(this);

    const fn = new NodejsFunction(this, 'Fn', {
      functionName: KILL_SWITCH_FUNCTION_NAME,
      entry: fileURLToPath(new URL('../../../services/kill-switch/src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.minutes(2),
      reservedConcurrentExecutions: KILL_SWITCH_RESERVED_CONCURRENCY,
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        logGroupName: `/aws/lambda/${KILL_SWITCH_FUNCTION_NAME}`,
        retention: logs.RetentionDays.ONE_YEAR,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        TAG_KEY: props.tagKey,
        EXCLUDED_PROJECTS: props.excludedProjects.join(','),
        STATE_PARAMETER,
        ALERT_TOPIC_ARN: props.alertTopic.topicArn,
        NODE_OPTIONS: '--enable-source-maps',
      },
      bundling: { minify: true, sourceMap: true },
    });
    props.alertTopic.grantPublish(fn);
    fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['tag:GetResources'], resources: ['*'] }));
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['lambda:GetFunctionConcurrency', 'lambda:PutFunctionConcurrency', 'lambda:DeleteFunctionConcurrency'],
        resources: [`arn:aws:lambda:${region}:${account}:function:*`],
      }),
    );
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['apigateway:GET', 'apigateway:PATCH'],
        resources: [`arn:aws:apigateway:${region}::/apis/*`],
      }),
    );
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ssm:GetParameter', 'ssm:PutParameter', 'ssm:DeleteParameter'],
        resources: [`arn:aws:ssm:${region}:${account}:parameter${STATE_PARAMETER}`],
      }),
    );

    const triggerTopic = new sns.Topic(this, 'TriggerTopic', {
      topicName: 'cost-kill-switch-triggers',
      displayName: 'Cost kill switch triggers',
    });
    triggerTopic.grantPublish(new iam.ServicePrincipal('budgets.amazonaws.com'));
    triggerTopic.grantPublish(new iam.ServicePrincipal('cloudwatch.amazonaws.com'));
    triggerTopic.addSubscription(new subscriptions.LambdaSubscription(fn));

    new budgets.CfnBudget(this, 'Budget', {
      budget: {
        budgetName: 'cost-kill-switch',
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: props.limitUsd, unit: 'USD' },
      },
      notificationsWithSubscribers: BUDGET_THRESHOLDS.map((threshold) => ({
        notification: {
          notificationType: 'ACTUAL',
          comparisonOperator: 'GREATER_THAN',
          threshold,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ subscriptionType: 'SNS', address: triggerTopic.topicArn }],
      })),
    });

    const tripwire = new cloudwatch.Alarm(this, 'InvocationTripwire', {
      alarmName: 'cost-kill-switch-lambda-invocations',
      alarmDescription:
        'Account-wide Lambda invocations spiked. Trips the cost kill switch, which turns off every app API.',
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Invocations',
        statistic: 'Sum',
        period: Duration.minutes(5),
      }),
      threshold: props.maxLambdaInvocationsPerFiveMinutes,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    tripwire.addAlarmAction(new actions.SnsAction(triggerTopic));
  }
}
