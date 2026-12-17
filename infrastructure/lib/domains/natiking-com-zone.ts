import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { Construct } from 'constructs';

/** natiking.com, served by GitHub Pages from the jamenwalz.github.io site. */
export class NatikingComZoneConstruct extends Construct {
  readonly zone: route53.PublicHostedZone;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    Tags.of(this).add('component', 'natiking-com-dns');

    this.zone = new route53.PublicHostedZone(this, 'Zone', { zoneName: 'natiking.com' });
    this.zone.applyRemovalPolicy(RemovalPolicy.RETAIN);

    new route53.ARecord(this, 'ApexA', {
      zone: this.zone,
      target: route53.RecordTarget.fromIpAddresses('185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'),
    });
    new route53.CnameRecord(this, 'Www', { zone: this.zone, recordName: 'www', domainName: 'jamenwalz.github.io' });
  }
}
