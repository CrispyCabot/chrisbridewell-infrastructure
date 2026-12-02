import type * as sns from 'aws-cdk-lib/aws-sns';

export interface KillSwitchConstructProps {
  /** Monthly account spend in USD at which every app's API is turned off. */
  readonly limitUsd: number;
  /** Account-wide Lambda invocations in five minutes that trip the switch before billing data catches up. */
  readonly maxLambdaInvocationsPerFiveMinutes: number;
  /** Receives an email when the switch trips or is restored. */
  readonly alertTopic: sns.ITopic;
  /** Tag key every app's resources carry; its value names the app. */
  readonly tagKey: string;
  /** Tag values whose resources are never turned off. */
  readonly excludedProjects: string[];
}
