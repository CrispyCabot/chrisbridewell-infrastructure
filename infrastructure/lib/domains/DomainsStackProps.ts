import type { StackProps } from 'aws-cdk-lib';

export interface DomainsStackProps extends StackProps {
  /** Inbox that support@ and the per-app addresses on chrisbridewell.dev forward to. */
  readonly emailForwardTo: string;
}
