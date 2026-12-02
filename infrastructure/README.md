# @chrisbridewell/infrastructure

Core AWS infrastructure shared across apps in the personal AWS account, as
[CDK](https://docs.aws.amazon.com/cdk/) v2 in TypeScript. Nothing is created
by hand in the console.

## Layout

```
bin/app.ts              entrypoint; instantiates the stacks
lib/
  main-stack.ts         composes the constructs below
  bootstrap-stack.ts    GitHub OIDC deploy role (references the account's
                         existing OIDC provider, owned by PosterWallsBootstrap)
  constructs/
    budget.ts            AWS Budgets cost alert + SNS email subscription
    cost-report.ts       cached Cost Explorer snapshot and its admin-only API
```

The cost report's Lambda code lives in `../services/cost-report/`.

## Stacks

| Stack | Deployed by | Contains |
|---|---|---|
| `CoreInfra` | GitHub Actions on push to `main` | the shared infrastructure |
| `CoreInfraBootstrap` | by hand, once, from a local admin identity | the deploy role |

`CoreInfraBootstrap` is deployed by hand, once. GitHub Actions cannot deploy
it, because it is what grants GitHub the ability to deploy anything.

## Commands

```bash
npx cdk synth --quiet     # generate templates; no AWS access needed
npx cdk diff              # compare against what is deployed
npx cdk deploy CoreInfra --require-approval never
```

`cdk.out/` is generated and git-ignored.

## Notes

- The monthly budget alert is $10, notifying at 50/80/100% of actual spend
  plus a forecasted-to-exceed-100% warning. After the first deploy, AWS sends
  an SNS subscription-confirmation email to the alert address — alerts do not
  deliver until that link is clicked.
- The shared Cognito pool has an `admin` group, published at the SSM
  parameter `/core/auth/admin-group`. Its members are admins in every app that
  checks it: apps read the `cognito:groups` claim of the access token. Members
  are added only by hand in the AWS console (Cognito, the pool, Groups, admin,
  Add user to group). No app or pipeline assigns members.
- The cost report splits the account's costs by the `project` tag, which
  every app stack applies to all its resources (this repo tags its own stacks
  `chrisbridewell-infrastructure`). Deploying activates `project`,
  `component` and `environment` as cost allocation tags and requests a
  12-month backfill so past months split too. Activation takes up to a day to
  show in Cost Explorer, and the backfill longer; until then costs show as
  untagged.
- Amounts are unblended costs before credits and refunds, so each app shows
  what it uses even when credits cover the bill.
- A Lambda builds the snapshot daily at 11:00 UTC and on each deploy that
  changes its code, and stores it in S3. Each run re-reads the last 7 days;
  once a week, and whenever the snapshot format version changes, it re-reads
  the full 12 months. Cost Explorer bills $0.01 per
  request, which comes to roughly $1 a month. `GET /costs` serves the cached
  snapshot and never calls Cost Explorer; `POST /costs/refresh` re-reads the
  last week at most once an hour. Both need a Cognito access token from any
  client of the shared pool whose user is in the `admin` group. The API URL
  is published at the SSM parameter `/core/costs/api-url`, and only the
  origins in `bin/app.ts` (`costReportOrigins`) may call it from a browser.
  API Gateway throttles it to 2 requests a second (burst 5).
- The OIDC provider for GitHub Actions is an account-level singleton already
  created by the `poster-walls-editor` repo's bootstrap stack; this repo's
  bootstrap stack references it rather than creating a second one.
