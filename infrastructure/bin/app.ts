#!/usr/bin/env node
import { App, Tags } from 'aws-cdk-lib';
import { BootstrapStack } from '../lib/bootstrap-stack.js';
import { DomainsStack } from '../lib/domains/domains-stack.js';
import { MainStack } from '../lib/main-stack.js';
import { SportsAdMuterStack } from '../lib/sports-ad-muter/sports-ad-muter-stack.js';

const app = new App();

// `exactOptionalPropertyTypes` forbids assigning `string | undefined` to an
// optional `string` field, so omit `account` entirely when unset instead of
// passing it through as `undefined`.
const env = {
  ...(process.env.CDK_DEFAULT_ACCOUNT ? { account: process.env.CDK_DEFAULT_ACCOUNT } : {}),
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

const main = new MainStack(app, 'CoreInfra', {
  stackName: 'CoreInfra',
  env,
  budgetLimitUsd: 10,
  appBudgetLimitUsd: 20,
  appProjects: [
    'ai-playground',
    'chrisbridewell-home-website',
    'collectible-catalog',
    'household-manager',
    'minecraft-servers',
    'open-world-baseball-sim',
    'photo-swiper',
    'poster-walls-editor',
    'sports-ad-muter',
    'wedding-website',
  ],
  alertEmail: 'cbridewell5@gmail.com',
  killSwitchLimitUsd: 100,
  killSwitchMaxLambdaInvocationsPerFiveMinutes: 10_000,
  costReportOrigins: ['https://chrisbridewell.dev', 'https://www.chrisbridewell.dev', 'http://localhost:5173'],
});

const bootstrap = new BootstrapStack(app, 'CoreInfraBootstrap', {
  stackName: 'CoreInfraBootstrap',
  env,
  githubOwner: 'CrispyCabot',
  githubRepo: 'chrisbridewell-infrastructure',
  githubOwnerId: '18431358',
  githubRepoId: '1336051234',
});

const sportsAdMuter = new SportsAdMuterStack(app, 'SportsAdMuter', { stackName: 'SportsAdMuter', env });
Tags.of(sportsAdMuter).add('environment', 'prd');
Tags.of(sportsAdMuter).add('project', 'sports-ad-muter');

const emailForwardTo = process.env.EMAIL_FORWARD_TO;
if (!emailForwardTo) throw new Error('EMAIL_FORWARD_TO is not set; it comes from the repository secret of the same name');
const domains = new DomainsStack(app, 'Domains', { stackName: 'Domains', env, emailForwardTo });

// Per PRACTICES.md: everything in the personal AWS account gets an
// environment tag. This repo currently only ever deploys one environment.
for (const stack of [main, bootstrap, domains]) {
  Tags.of(stack).add('environment', 'prd');
  Tags.of(stack).add('project', 'chrisbridewell-infrastructure');
}
