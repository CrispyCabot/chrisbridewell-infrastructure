import type * as route53 from 'aws-cdk-lib/aws-route53';

export interface EmailForwardingConstructProps {
  readonly zone: route53.IPublicHostedZone;
  /** Local parts on the zone's domain whose mail is forwarded. */
  readonly addresses: string[];
  /** Kept out of this public repo; comes from the EMAIL_FORWARD_TO deploy secret. */
  readonly destination: string;
}
