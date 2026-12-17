import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { Construct } from 'constructs';

const FIREBASE_HOSTING_IP = '199.36.158.100';

/** wiffle.ninja, served by Firebase Hosting. */
export class WiffleNinjaZoneConstruct extends Construct {
  readonly zone: route53.PublicHostedZone;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    Tags.of(this).add('component', 'wiffle-ninja-dns');

    this.zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: 'wiffle.ninja' });
    this.zone.applyRemovalPolicy(RemovalPolicy.RETAIN);

    new route53.ARecord(this, 'ApexA', { zone: this.zone, target: route53.RecordTarget.fromIpAddresses(FIREBASE_HOSTING_IP) });
    new route53.ARecord(this, 'WwwA', { zone: this.zone, recordName: 'www', target: route53.RecordTarget.fromIpAddresses(FIREBASE_HOSTING_IP) });
    new route53.TxtRecord(this, 'ApexTxt', {
      zone: this.zone,
      values: ['google-site-verification=dJQIAcT4dY-ecBeat_EiCCbjXSH6N8Sb_dq2zfHM7l0'],
    });
  }
}
