import { CfnOutput, Fn, Stack, type StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { ChrisbridewellDevZoneConstruct } from './chrisbridewell-dev-zone.js';
import { NatikingComZoneConstruct } from './natiking-com-zone.js';
import { WiffleNinjaZoneConstruct } from './wiffle-ninja-zone.js';

/** Route 53 hosted zones for the domains registered to this account. */
export class DomainsStack extends Stack {
  constructor(scope: Construct, id: string, props: StackProps) {
    super(scope, id, props);

    const zones = {
      ChrisbridewellDev: new ChrisbridewellDevZoneConstruct(this, 'ChrisbridewellDev').zone,
      NatikingCom: new NatikingComZoneConstruct(this, 'NatikingCom').zone,
      WiffleNinja: new WiffleNinjaZoneConstruct(this, 'WiffleNinja').zone,
    };

    for (const [name, zone] of Object.entries(zones)) {
      new CfnOutput(this, `${name}NameServers`, { value: Fn.join(' ', zone.hostedZoneNameServers!) });
    }
  }
}
