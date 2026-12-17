import { CfnOutput, Fn, Stack } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { ChrisbridewellDevZoneConstruct } from './chrisbridewell-dev-zone.js';
import type { DomainsStackProps } from './DomainsStackProps.js';
import { EmailForwardingConstruct } from './email-forwarding.js';
import { NatikingComZoneConstruct } from './natiking-com-zone.js';
import { WiffleNinjaZoneConstruct } from './wiffle-ninja-zone.js';

/** Route 53 hosted zones for the domains registered to this account, and chrisbridewell.dev's email forwarding. */
export class DomainsStack extends Stack {
  constructor(scope: Construct, id: string, props: DomainsStackProps) {
    super(scope, id, props);

    const zones = {
      ChrisbridewellDev: new ChrisbridewellDevZoneConstruct(this, 'ChrisbridewellDev').zone,
      NatikingCom: new NatikingComZoneConstruct(this, 'NatikingCom').zone,
      WiffleNinja: new WiffleNinjaZoneConstruct(this, 'WiffleNinja').zone,
    };

    new EmailForwardingConstruct(this, 'ChrisbridewellDevEmail', {
      zone: zones.ChrisbridewellDev,
      addresses: ['support', 'householdmanager', 'collectiblecatalog'],
      destination: props.emailForwardTo,
    });

    for (const [name, zone] of Object.entries(zones)) {
      new CfnOutput(this, `${name}NameServers`, { value: Fn.join(' ', zone.hostedZoneNameServers!) });
    }
  }
}
