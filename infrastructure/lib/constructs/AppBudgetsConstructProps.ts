import type * as sns from 'aws-cdk-lib/aws-sns';

export interface AppBudgetsConstructProps {
  /** `project` tag values, one budget each. */
  readonly projects: string[];
  /** Monthly cost limit in USD for each app. */
  readonly limitUsd: number;
  readonly tagKey: string;
  readonly alertTopic: sns.ITopic;
}
