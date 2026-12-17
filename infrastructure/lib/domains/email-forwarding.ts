import { Duration, RemovalPolicy, Stack, Tags } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as sesActions from 'aws-cdk-lib/aws-ses-actions';
import * as cr from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import type { EmailForwardingConstructProps } from './EmailForwardingConstructProps.js';

const FUNCTION_NAME = 'email-forwarder';
const KEY_PREFIX = 'incoming/';
const KEPT_DAYS = 30;

/**
 * Receives mail for the listed addresses with SES, keeps each message in S3 for
 * 30 days, and forwards it to one inbox from forwarder@ on the same domain.
 */
export class EmailForwardingConstruct extends Construct {
  constructor(scope: Construct, id: string, props: EmailForwardingConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'email-forwarding');
    const { region, account } = Stack.of(this);
    const domain = props.zone.zoneName;

    new ses.EmailIdentity(this, 'Identity', {
      identity: ses.Identity.publicHostedZone(props.zone),
      mailFromDomain: `mail.${domain}`,
    });
    new route53.TxtRecord(this, 'Dmarc', { zone: props.zone, recordName: '_dmarc', values: ['v=DMARC1; p=none'] });
    new route53.MxRecord(this, 'Mx', {
      zone: props.zone,
      values: [{ priority: 10, hostName: `inbound-smtp.${region}.amazonaws.com` }],
    });

    const bucket = new s3.Bucket(this, 'Received', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [{ prefix: KEY_PREFIX, expiration: Duration.days(KEPT_DAYS) }],
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const fn = new NodejsFunction(this, 'Fn', {
      functionName: FUNCTION_NAME,
      entry: fileURLToPath(new URL('../../../services/email-forwarder/src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(30),
      logGroup: new logs.LogGroup(this, 'FnLogGroup', {
        logGroupName: `/aws/lambda/${FUNCTION_NAME}`,
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        BUCKET: bucket.bucketName,
        KEY_PREFIX,
        FORWARDER_ADDRESS: `forwarder@${domain}`,
        DESTINATION: props.destination,
        NODE_OPTIONS: '--enable-source-maps',
      },
      bundling: { minify: true, sourceMap: true },
    });
    bucket.grantRead(fn);
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail', 'ses:SendRawEmail'],
        resources: [`arn:aws:ses:${region}:${account}:identity/*`],
      }),
    );

    const ruleSet = new ses.ReceiptRuleSet(this, 'RuleSet', {
      rules: [
        {
          recipients: props.addresses.map((address) => `${address}@${domain}`),
          scanEnabled: true,
          actions: [
            // aws-cdk-lib's Bucket type clashes with IBucket under exactOptionalPropertyTypes.
            new sesActions.S3({ bucket: bucket as s3.IBucket, objectKeyPrefix: KEY_PREFIX }),
            new sesActions.Lambda({ function: fn, invocationType: sesActions.LambdaInvocationType.EVENT }),
          ],
        },
      ],
    });

    // SES receives with only one active rule set per region, and CloudFormation cannot activate one.
    new cr.AwsCustomResource(this, 'ActivateRuleSet', {
      onUpdate: {
        service: 'SES',
        action: 'setActiveReceiptRuleSet',
        parameters: { RuleSetName: ruleSet.receiptRuleSetName },
        physicalResourceId: cr.PhysicalResourceId.of('active-receipt-rule-set'),
      },
      onDelete: { service: 'SES', action: 'setActiveReceiptRuleSet', parameters: {} },
      policy: cr.AwsCustomResourcePolicy.fromSdkCalls({ resources: cr.AwsCustomResourcePolicy.ANY_RESOURCE }),
      installLatestAwsSdk: false,
    });
  }
}
