import { Duration, RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import * as cr from 'aws-cdk-lib/custom-resources';
import * as triggers from 'aws-cdk-lib/triggers';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import type { CostReportConstructProps } from './CostReportConstructProps.js';

export const COST_API_RATE_LIMIT = 2;
export const COST_API_BURST_LIMIT = 5;
export const COST_REPORT_RESERVED_CONCURRENCY = 2;

const BACKFILL_MONTHS = 12;

function backfillFrom(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - BACKFILL_MONTHS, 1)).toISOString();
}

/**
 * A daily snapshot of Cost Explorer data split by the app tag, cached in S3 and
 * served to admins over an HTTP API, so page loads never call Cost Explorer.
 */
export class CostReportConstruct extends Construct {
  readonly httpApi: apigwv2.HttpApi;

  constructor(scope: Construct, id: string, props: CostReportConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'cost-report');

    const bucket = new s3.Bucket(this, 'SnapshotBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const fn = new NodejsFunction(this, 'Fn', {
      entry: fileURLToPath(new URL('../../../services/cost-report/src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.minutes(2),
      reservedConcurrentExecutions: COST_REPORT_RESERVED_CONCURRENCY,
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        BUCKET_NAME: bucket.bucketName,
        USER_POOL_ID: props.userPoolId,
        ADMIN_GROUP: props.adminGroup,
        TAG_KEY: props.tagKey,
        NODE_OPTIONS: '--enable-source-maps',
      },
      bundling: { minify: true, sourceMap: true },
    });
    bucket.grantReadWrite(fn);
    fn.addToRolePolicy(
      new iam.PolicyStatement({ actions: ['ce:GetCostAndUsage', 'ce:GetCostForecast'], resources: ['*'] }),
    );

    new events.Rule(this, 'DailyRefresh', {
      schedule: events.Schedule.cron({ minute: '0', hour: '11' }),
      targets: [new targets.LambdaFunction(fn)],
    });

    this.httpApi = new apigwv2.HttpApi(this, 'HttpApi', {
      corsPreflight: {
        allowOrigins: props.allowedOrigins,
        allowMethods: [apigwv2.CorsHttpMethod.GET, apigwv2.CorsHttpMethod.POST],
        allowHeaders: ['authorization', 'content-type'],
        maxAge: Duration.hours(1),
      },
    });
    const integration = new HttpLambdaIntegration('Integration', fn);
    this.httpApi.addRoutes({ path: '/costs', methods: [apigwv2.HttpMethod.GET], integration });
    this.httpApi.addRoutes({ path: '/costs/refresh', methods: [apigwv2.HttpMethod.POST], integration });
    const stage = this.httpApi.defaultStage?.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: COST_API_RATE_LIMIT, throttlingBurstLimit: COST_API_BURST_LIMIT };

    new ssm.StringParameter(this, 'ApiUrlParam', {
      parameterName: '/core/costs/api-url',
      stringValue: this.httpApi.apiEndpoint,
      description: 'Admin-only cost report API. GET /costs returns the latest cached snapshot.',
    });

    // Billing setup must never block a core deploy; if either call is refused, the tags
    // can be activated and backfilled by hand in Billing, under Cost allocation tags.
    const activateTags = new cr.AwsCustomResource(this, 'ActivateCostAllocationTags', {
      onUpdate: {
        service: 'CostExplorer',
        action: 'UpdateCostAllocationTagsStatus',
        parameters: {
          CostAllocationTagsStatus: [props.tagKey, ...props.extraCostAllocationTags].map((TagKey) => ({
            TagKey,
            Status: 'Active',
          })),
        },
        physicalResourceId: cr.PhysicalResourceId.of('cost-allocation-tags'),
        ignoreErrorCodesMatching: '.*',
      },
      policy: cr.AwsCustomResourcePolicy.fromStatements([
        new iam.PolicyStatement({ actions: ['ce:UpdateCostAllocationTagsStatus'], resources: ['*'] }),
      ]),
      installLatestAwsSdk: false,
    });

    const backfill = new cr.AwsCustomResource(this, 'BackfillCostAllocationTags', {
      onCreate: {
        service: 'CostExplorer',
        action: 'StartCostAllocationTagBackfill',
        parameters: { BackfillFrom: backfillFrom() },
        physicalResourceId: cr.PhysicalResourceId.of('cost-allocation-tag-backfill'),
        ignoreErrorCodesMatching: '.*',
      },
      policy: cr.AwsCustomResourcePolicy.fromStatements([
        new iam.PolicyStatement({ actions: ['ce:StartCostAllocationTagBackfill'], resources: ['*'] }),
      ]),
      installLatestAwsSdk: false,
    });
    backfill.node.addDependency(activateTags);

    new triggers.Trigger(this, 'RefreshOnDeploy', {
      handler: fn,
      invocationType: triggers.InvocationType.EVENT,
      executeAfter: [bucket],
    });
  }
}
