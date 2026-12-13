import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { RecordingsBucketConstruct } from './recordings-bucket.js';

/** Everything the CrispyCabot/sports-ad-muter project keeps in AWS. It runs on a Raspberry Pi and has no API or website. */
export class SportsAdMuterStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);

    const recordings = new RecordingsBucketConstruct(this, 'Recordings');

    new CfnOutput(this, 'RecordingsBucketName', { value: recordings.bucket.bucketName });
  }
}
