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
    app-budgets.ts       one monthly budget per app, filtered by its project tag
    cost-report.ts       cached Cost Explorer snapshot and its admin-only API
    kill-switch.ts       turns off every app's API past a hard spending limit
    account-deletion.ts  deletes a shared-pool account after every app purges it
  domains/
    domains-stack.ts          hosted zones for the account's domains
    chrisbridewell-dev-zone.ts  apex records and the app subdomain delegations
    natiking-com-zone.ts      natiking.com (GitHub Pages)
    wiffle-ninja-zone.ts      wiffle.ninja (Firebase Hosting)
    email-forwarding.ts       SES receiving and forwarding for chrisbridewell.dev
```

Lambda code lives in `../services/cost-report/`, `../services/kill-switch/`,
`../services/account-deletion/` and `../services/email-forwarder/`.

## Stacks

| Stack | Deployed by | Contains |
|---|---|---|
| `CoreInfra` | GitHub Actions on push to `main` | the shared infrastructure |
| `Domains` | GitHub Actions on push to `main` | Route 53 hosted zones for chrisbridewell.dev, natiking.com and wiffle.ninja |
| `CoreInfraBootstrap` | by hand, once, from a local admin identity | the deploy role |

`CoreInfraBootstrap` is deployed by hand, once. GitHub Actions cannot deploy
it, because it is what grants GitHub the ability to deploy anything.

## Commands

```bash
npx cdk synth --quiet     # generate templates; no AWS access needed
npx cdk diff              # compare against what is deployed
npx cdk deploy CoreInfra Domains --require-approval never
```

`cdk.out/` is generated and git-ignored.

## Notes

- The monthly budget alert is $10, notifying at 50/80/100% of actual spend
  plus a forecasted-to-exceed-100% warning. After the first deploy, AWS sends
  an SNS subscription-confirmation email to the alert address — alerts do not
  deliver until that link is clicked.
- Each app also has its own monthly budget, named `<project>-monthly` and
  filtered by its `project` tag, so one app's spend can't hide in the account
  total. The limit is `appBudgetLimitUsd` in `bin/app.ts` (currently $20 a
  month for every app), and they email the same alert address at 80% and 100%
  of actual spend. The apps covered are listed in `appProjects`; add a new
  app's `project` tag there when it is created.
- The ad muter's `SportsAdMuter` stack (its recordings bucket and Pi upload
  user) is deployed from its own repo, CrispyCabot/sports-ad-muter, not from
  here. It is still in `appProjects` for the budgets.
- The shared Cognito pool has an `admin` group, published at the SSM
  parameter `/core/auth/admin-group`. Its members are admins in every app that
  checks it: apps read the `cognito:groups` claim of the access token. Members
  are added only by hand in the AWS console (Cognito, the pool, Groups, admin,
  Add user to group). No app or pipeline assigns admin members.
- It also has a `pro` group, published at `/core/auth/pro-group`. Its members
  get Pro in every app with paid tiers without paying; `admin` members do too.
  Members are added with the **Add Pro user** workflow (see "Giving a user
  Pro") or by hand in the console (Groups, pro, Add user to group). No app
  assigns members.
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

## Domains

The `Domains` stack holds a Route 53 hosted zone for each domain registered to
this account: chrisbridewell.dev, natiking.com and wiffle.ninja. The zones are
retained if the stack is deleted. Its outputs list each zone's name servers,
which are what the registrar points the domain at.

- chrisbridewell.dev: the apex is an alias, and `www` a CNAME, to the home
  website's CloudFront distribution (CrispyCabot/chrisbridewell-home-website);
  the two `_...` CNAMEs keep that site's ACM certificate renewing; the TXT
  record verifies the domain in Search Console. Each app subdomain is
  delegated by NS records to the hosted zone in that app's own stack. A new
  app's delegation is added to `APP_ZONE_DELEGATIONS` with the name servers
  from its stack's output. A short Minecraft server address such as
  `server.chrisbridewell.dev` is a CNAME to `server.minecraft.chrisbridewell.dev`;
  add its name to `MINECRAFT_SHORT_NAMES`.
- natiking.com points at GitHub Pages and wiffle.ninja at Firebase Hosting.

### Email forwarding

Mail to support@, householdmanager@ and collectiblecatalog@chrisbridewell.dev
reaches SES through the apex MX record. SES keeps each message in an S3 bucket
for 30 days and the `email-forwarder` Lambda sends a copy to one inbox, from
forwarder@chrisbridewell.dev with the original sender as Reply-To. The inbox
address comes from the `EMAIL_FORWARD_TO` repository secret, so it never
appears in this public repo; synth fails without it. To forward another
address, add its local part to the list in `domains-stack.ts`. The same stack
verifies chrisbridewell.dev as an SES identity (DKIM, a `mail.` MAIL FROM
domain and DMARC), which other senders on the domain can use.

The `Compare DNS` workflow asks Namecheap's name server and each Route 53 zone
the same questions and lists every answer that differs. Run it before
changing a domain's name servers. The apex A and AAAA answers of
chrisbridewell.dev can differ only in which CloudFront addresses they return.

## Cost kill switch

When the account's spend passes a hard limit, the `cost-kill-switch` Lambda
turns off every app's API. Websites keep loading; anything that calls an app
API fails until it is restored. Settings live in `bin/app.ts`
(`killSwitchLimitUsd`, currently $100 a month, and
`killSwitchMaxLambdaInvocationsPerFiveMinutes`, currently 10,000).

What trips it, through the `cost-kill-switch-triggers` SNS topic:

- The `cost-kill-switch` budget, when actual monthly spend passes 100%, 150%
  and 200% of the limit. Budgets data updates only a few times a day, so this
  fires hours after the spend happened. Each threshold notifies once a month,
  so the higher ones trip it again if it is restored while spend keeps rising.
- The `cost-kill-switch-lambda-invocations` alarm, when the whole account runs
  more Lambda invocations in five minutes than the setting allows. This is the
  fast tripwire for a runaway loop or bot traffic.

What it turns off: every Lambda function and HTTP API whose `project` tag is
not `chrisbridewell-infrastructure`, found through the Resource Groups Tagging
API, so new apps are covered as long as they tag their resources. It sets each
function's reserved concurrency to 0 and each API stage's default and per-route
throttle to 0 requests per second. Before changing anything it saves the
previous settings to the SSM parameter `/core/kill-switch/state`, and it emails
the budget alert address with what it turned off. Core infrastructure (Cognito,
the cost report, the kill switch itself) and CloudFront are never touched.

Turning things back on: in GitHub, open this repo's Actions tab, choose
**Kill switch**, then **Run workflow** with action `restore`. It puts back each
function's previous reserved concurrency (or removes the reservation if it had
none) and each stage's previous throttle, deletes the saved state, and emails a
confirmation. App Lambdas set their reserved concurrency in their own CDK
code; a trip reads those values before zeroing them, so restore puts the same
numbers back.
`status` shows whether it is tripped and what it covers; `trip` turns
everything off by hand. From a terminal with AWS access, the same actions are:

```bash
aws lambda invoke --function-name cost-kill-switch --cli-binary-format raw-in-base64-out \
  --payload '{"action":"restore"}' result.json && cat result.json
```

Look at the cost report at chrisbridewell.dev/admin to find what spent the
money before restoring. Notes:

- A stage that had no throttle before the trip comes back with the account
  default (10,000 requests per second, burst 5,000), because a stage throttle
  cannot be unset once written.
- Deploying an app while the switch is tripped can lift that app's API
  throttle if the deploy changes its stage, and can put back its Lambda's
  reserved concurrency if the deploy changes the function. Restore first, or
  run `trip` again after the deploy; a second trip keeps the values saved by
  the first.
- The kill switch and cost report Lambdas each reserve 2 concurrent executions
  (`KILL_SWITCH_RESERVED_CONCURRENCY`, `COST_REPORT_RESERVED_CONCURRENCY`), so
  the kill switch can always run, even when the account is busy, and a restore
  can run while a trip is still finishing.
- Running `trip` again while tripped keeps the originally saved settings and
  adds any resources created since.

## Giving a user Pro

The **Add Pro user** workflow (Actions tab, **Run workflow**) takes an email,
finds that user in the shared pool and adds them to the `pro` group. It runs
`scripts/add-pro-user.sh <email>`, which can also run from a terminal signed
in to the account.

- It changes nothing unless exactly one shared-pool user has that email; with
  none or several it lists what it found and fails.
- A user already in `pro` is left as is.
- Pro shows in the apps once the user's access token refreshes (normally
  within an hour), or right away after signing out and back in.

## Account deletion

One account in the shared Cognito pool signs in to every app, so deleting an
account removes the user's data from every app and then the Cognito user.

```
app UI (DeleteAccountPanel / DeleteAccountPage in @chrisbridewell/auth)
  -> app API: DELETE /v1/account (verifies the user's token)
    -> account-deletion Lambda  {"sub", "requestedBy"}
      -> every <app>-account-purge Lambda listed under /core/account-deletion/purgers  {"sub", "email"}
      -> AdminDeleteUser, only if every purge succeeded
```

- The `account-deletion` Lambda (name published at the SSM parameter
  `/core/account-deletion/function-name`) returns
  `{ deleted, purged, failed }`. When any purge fails it leaves the Cognito
  user in place and returns `deleted: false`, so the user can try again.
- Each app registers its purge Lambda by writing its function name to the SSM
  parameter `/core/account-deletion/purgers/<project>`. The function must be
  named `<project>-account-purge`, because the deletion Lambda may only invoke
  functions ending in `-account-purge`. A purge must be idempotent: it can run
  more than once for the same user, and it may run after the Cognito user is
  already gone (`email` is then `null`).
- Each app's API role needs `lambda:InvokeFunction` on the `account-deletion`
  function. The call is synchronous and the deletion Lambda times out after 25
  seconds, under API Gateway's 30-second limit.
- A new app on the shared pool must add a purge Lambda before launch, or its
  users' data survives their account.
- While the cost kill switch is tripped, app purge Lambdas have no
  concurrency, so deletions fail and the user is asked to try again later.
- The deletion Lambda reserves 2 concurrent executions
  (`ACCOUNT_DELETION_RESERVED_CONCURRENCY`).

### Wiping a user

The **Wipe user** workflow (Actions tab, **Run workflow**) wipes one user from
every app and every Cognito pool in the account, for resetting test accounts.
It runs `scripts/wipe-user.sh`, which can also run from a terminal signed in
to the account (`USER_WIPE_ALLOWED_EMAILS=<email> bash scripts/wipe-user.sh <email> --dry-run`).

- Only emails listed in the `USER_WIPE_ALLOWED_EMAILS` repo variable (comma
  separated) can be wiped; any other email stops the run before anything is
  read or changed. The list lives in a repo variable so addresses stay out of
  this public repo. Change it in Settings, Secrets and variables, Actions,
  Variables.
- `dry_run` is on by default: it lists every pool the email is in, each user's
  sub, status and groups, the deletion Lambda for each pool and the apps
  registered under `/core/account-deletion/purgers`, and deletes nothing.
- For the shared pool it invokes the `account-deletion` Lambda, which runs
  every registered app purge and then deletes the Cognito user. For any other
  pool named `<prefix>-users` (an app's own dev pool, such as
  `poster-walls-editor-dev-users`) it invokes `<prefix>-account-deletion`, that
  app's dev stand-in, which purges its dev data and deletes the user. A new
  app with its own pool keeps that naming so the wipe finds it. If the email
  is in a pool with no matching Lambda, the run stops before deleting anything.
- Deleting the Cognito user also removes its `pro` and `admin` group
  memberships; add `pro` back with the Add Pro user workflow, and `admin` by
  hand, on the new account if needed.
- Paddle customers and subscriptions are not touched. Data in apps without
  Cognito accounts (the family recipe sites, the wedding website) is not
  covered.
