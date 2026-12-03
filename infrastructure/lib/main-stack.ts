import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import { AccountDeletionConstruct } from './constructs/account-deletion.js';
import { AppBudgetsConstruct } from './constructs/app-budgets.js';
import { AuthConstruct } from './constructs/auth.js';
import { BudgetConstruct } from './constructs/budget.js';
import { CostReportConstruct } from './constructs/cost-report.js';
import { KillSwitchConstruct } from './constructs/kill-switch.js';

export interface MainStackProps extends StackProps {
  readonly budgetLimitUsd: number;
  readonly appBudgetLimitUsd: number;
  readonly appProjects: string[];
  readonly alertEmail: string;
  readonly killSwitchLimitUsd: number;
  readonly killSwitchMaxLambdaInvocationsPerFiveMinutes: number;
  readonly costReportOrigins: string[];
}

export class MainStack extends Stack {
  constructor(scope: Construct, id: string, props: MainStackProps) {
    super(scope, id, props);

    const budget = new BudgetConstruct(this, 'Budget', {
      limitUsd: props.budgetLimitUsd,
      alertEmail: props.alertEmail,
    });

    new AppBudgetsConstruct(this, 'AppBudgets', {
      projects: props.appProjects,
      limitUsd: props.appBudgetLimitUsd,
      tagKey: 'project',
      alertTopic: budget.topic,
    });

    new KillSwitchConstruct(this, 'KillSwitch', {
      limitUsd: props.killSwitchLimitUsd,
      maxLambdaInvocationsPerFiveMinutes: props.killSwitchMaxLambdaInvocationsPerFiveMinutes,
      alertTopic: budget.topic,
      tagKey: 'project',
      excludedProjects: ['chrisbridewell-infrastructure'],
    });

    new CfnOutput(this, 'BudgetAlertEmail', {
      description: 'Check this inbox for an SNS subscription-confirmation email after first deploy — alerts do not deliver until it is confirmed',
      value: props.alertEmail,
    });

    const auth = new AuthConstruct(this, 'Auth');

    new CfnOutput(this, 'UserPoolId', { value: auth.userPoolId });
    new CfnOutput(this, 'CognitoHostedDomain', { value: auth.hostedDomain });
    new CfnOutput(this, 'AdminGroupName', { value: auth.adminGroupName });

    new AccountDeletionConstruct(this, 'AccountDeletion', { userPool: auth.userPool });

    const costReport = new CostReportConstruct(this, 'CostReport', {
      userPoolId: auth.userPoolId,
      adminGroup: auth.adminGroupName,
      allowedOrigins: props.costReportOrigins,
      tagKey: 'project',
      extraCostAllocationTags: ['component', 'environment'],
    });

    new CfnOutput(this, 'CostReportApiUrl', { value: costReport.httpApi.apiEndpoint });
  }
}
