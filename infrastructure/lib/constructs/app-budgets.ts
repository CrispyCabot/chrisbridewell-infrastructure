import * as budgets from 'aws-cdk-lib/aws-budgets';
import { Construct } from 'constructs';
import type { AppBudgetsConstructProps } from './AppBudgetsConstructProps.js';

const ACTUAL_THRESHOLDS = [80, 100];

/** One monthly cost budget per app, filtered by its `project` tag, so one app's spend can't hide in the account total. */
export class AppBudgetsConstruct extends Construct {
  constructor(scope: Construct, id: string, props: AppBudgetsConstructProps) {
    super(scope, id);

    const subscribers: budgets.CfnBudget.SubscriberProperty[] = [
      { subscriptionType: 'SNS', address: props.alertTopic.topicArn },
    ];

    for (const project of props.projects) {
      new budgets.CfnBudget(this, project, {
        budget: {
          budgetName: `${project}-monthly`,
          budgetType: 'COST',
          timeUnit: 'MONTHLY',
          budgetLimit: { amount: props.limitUsd, unit: 'USD' },
          costFilters: { TagKeyValue: [`user:${props.tagKey}$${project}`] },
        },
        notificationsWithSubscribers: ACTUAL_THRESHOLDS.map((threshold) => ({
          notification: {
            notificationType: 'ACTUAL',
            comparisonOperator: 'GREATER_THAN',
            threshold,
            thresholdType: 'PERCENTAGE',
          },
          subscribers,
        })),
      });
    }
  }
}
