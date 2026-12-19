import { RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { CloudFrontTarget } from 'aws-cdk-lib/aws-route53-targets';
import { Construct } from 'constructs';

const HOME_WEBSITE_DISTRIBUTION = 'dsxyvy95zwwvd.cloudfront.net';

/** Name servers of each app's own hosted zone, which lives in that app's stack. */
const APP_ZONE_DELEGATIONS: Record<string, string[]> = {
  'ai-playground': ['ns-1358.awsdns-41.org', 'ns-1801.awsdns-33.co.uk', 'ns-322.awsdns-40.com', 'ns-674.awsdns-20.net'],
  chrismaddierecipes: ['ns-1089.awsdns-08.org', 'ns-1891.awsdns-44.co.uk', 'ns-127.awsdns-15.com', 'ns-720.awsdns-26.net'],
  'collectible-catalog': ['ns-1226.awsdns-25.org', 'ns-1817.awsdns-35.co.uk', 'ns-220.awsdns-27.com', 'ns-924.awsdns-51.net'],
  'household-manager': ['ns-1154.awsdns-16.org', 'ns-1931.awsdns-49.co.uk', 'ns-62.awsdns-07.com', 'ns-760.awsdns-31.net'],
  minecraft: ['ns-1200.awsdns-22.org', 'ns-2005.awsdns-58.co.uk', 'ns-232.awsdns-29.com', 'ns-618.awsdns-13.net'],
  'open-world-baseball-sim': ['ns-1201.awsdns-22.org', 'ns-1555.awsdns-02.co.uk', 'ns-284.awsdns-35.com', 'ns-625.awsdns-14.net'],
  'photo-swiper': ['ns-1416.awsdns-49.org', 'ns-1966.awsdns-53.co.uk', 'ns-434.awsdns-54.com', 'ns-669.awsdns-19.net'],
  'poster-editor': ['ns-1328.awsdns-38.org', 'ns-1600.awsdns-08.co.uk', 'ns-268.awsdns-33.com', 'ns-559.awsdns-05.net'],
};

/** Short Minecraft server addresses, each pointing at the server's record in the app's own zone. */
const MINECRAFT_SHORT_NAMES = ['server'];

/** ACM DNS validation for the home website's certificate; ACM renews it only while these resolve. */
const HOME_WEBSITE_CERTIFICATE_VALIDATIONS: Record<string, string> = {
  _3c52d1b26d69d5f359b4fdcd9c4b583b: '_79e9e703b46a8e2be0246db9c46d07da.wzccmgtwzk.acm-validations.aws',
  '_71ddc664a623efe5c6f911b3a2a923cf.www': '_f46be0c39d6b3b2d6fcc28b5f05caa67.wzccmgtwzk.acm-validations.aws',
};

/** The chrisbridewell.dev apex zone: the home website, Search Console and the delegation of every app subdomain. */
export class ChrisbridewellDevZoneConstruct extends Construct {
  readonly zone: route53.PublicHostedZone;

  constructor(scope: Construct, id: string) {
    super(scope, id);
    Tags.of(this).add('component', 'chrisbridewell-dev-dns');

    this.zone = new route53.PublicHostedZone(this, 'Zone', {
      zoneName: 'chrisbridewell.dev',
      comment: 'chrisbridewell.dev apex; app subdomains are delegated to their own zones',
    });
    this.zone.applyRemovalPolicy(RemovalPolicy.RETAIN);

    const homeWebsite = route53.RecordTarget.fromAlias({
      bind: () => ({ dnsName: HOME_WEBSITE_DISTRIBUTION, hostedZoneId: CloudFrontTarget.CLOUDFRONT_ZONE_ID }),
    });
    new route53.ARecord(this, 'ApexA', { zone: this.zone, target: homeWebsite });
    new route53.AaaaRecord(this, 'ApexAaaa', { zone: this.zone, target: homeWebsite });
    new route53.CnameRecord(this, 'Www', { zone: this.zone, recordName: 'www', domainName: HOME_WEBSITE_DISTRIBUTION });

    new route53.TxtRecord(this, 'ApexTxt', {
      zone: this.zone,
      values: ['google-site-verification=D6EbHPYzjUXaNlMcfZwcggerb1QsV2WNeHqqpQblw-U'],
    });

    for (const [label, target] of Object.entries(HOME_WEBSITE_CERTIFICATE_VALIDATIONS)) {
      new route53.CnameRecord(this, `CertificateValidation-${label}`, { zone: this.zone, recordName: label, domainName: target });
    }

    for (const name of MINECRAFT_SHORT_NAMES) {
      new route53.CnameRecord(this, `Minecraft-${name}`, {
        zone: this.zone,
        recordName: name,
        domainName: `${name}.minecraft.chrisbridewell.dev`,
      });
    }

    for (const [subdomain, nameServers] of Object.entries(APP_ZONE_DELEGATIONS)) {
      new route53.NsRecord(this, `Delegation-${subdomain}`, { zone: this.zone, recordName: subdomain, values: nameServers });
    }
  }
}
