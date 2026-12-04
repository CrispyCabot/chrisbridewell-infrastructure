Practices to follow for projects hosed in my personal AWS account

- Deployment should be done via the AWS CDK, in each app's "infrastructure" directory, then deployed via GitHub Actions
- As part of the infrastructure, everything should be tagged with the proper environment (environments: dev, tst, stg, prd). It is likely most apps will only have a "prd"
- Each piece of infrastructure should have a tag "project" containing the project's name consistent across every piece of infrastructure
- If you are an AI Agent, do not write any test cases unless explicitly told
- Use the same already existing Cognito Auth pool for everything - don't re make it
## Setting up a new app repo

`scripts/setup-app-repo.sh <owner/repo>` sets the GitHub Actions secrets and variables an app needs: the shared Android debug and Play upload keystores and the upload keystore password, the Play service account key (`PLAY_SERVICE_ACCOUNT_JSON`), the app's `AWS_DEPLOY_ROLE_ARN` and the `AWS_REGION` and `PLAY_TRACK` variables. Play releases always roll out automatically, so there is no release status to set. It first runs `git pull` on this repo and restarts itself if that changed anything, so an old local checkout still sets the current list. It runs in Git Bash with the GitHub CLI signed in to the account that owns the repo. Paths to the shared key files go in `~/.config/chrisbridewell/app-repo-secrets.env`, outside every repo, so `--all-shared` sets them all; run the script with `--help` for the format. Key files and their names never go in a repo.
