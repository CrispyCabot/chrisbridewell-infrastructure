#!/usr/bin/env bash
# Sets the GitHub Actions secrets and variables an app repo needs. Values only ever go to gh through stdin.
set -euo pipefail

CONFIG="${APP_REPO_SECRETS_CONFIG:-$HOME/.config/chrisbridewell/app-repo-secrets.env}"

update_and_rerun() {
  local dir before
  dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  before="$(git -C "$dir" rev-parse HEAD)"
  if ! git -C "$dir" pull --ff-only --quiet; then
    echo "Couldn't update chrisbridewell-infrastructure with git pull; using the local copy." >&2
    return
  fi
  # Bash reads a script as it runs, so a changed script must be restarted from here.
  if [ "$(git -C "$dir" rev-parse HEAD)" != "$before" ]; then
    echo "Updated chrisbridewell-infrastructure; running the new script."
    SETUP_APP_REPO_UPDATED=1 exec bash "$dir/setup-app-repo.sh" "$@"
  fi
}
if [ -z "${SETUP_APP_REPO_UPDATED:-}" ]; then update_and_rerun "$@"; fi

usage() {
  cat <<USAGE
Usage: scripts/setup-app-repo.sh <owner/repo> [options]

Sets whichever of these it is given; anything left out is skipped and listed at the end.

  --debug-keystore <file>        ANDROID_DEBUG_KEYSTORE (shared debug keystore, sent base64)
  --upload-keystore <file>       ANDROID_UPLOAD_KEYSTORE (shared Play upload keystore, sent base64)
  --upload-password              ANDROID_UPLOAD_KEYSTORE_PASSWORD (asked for, never typed on the command line)
  --play-service-account <file>  PLAY_SERVICE_ACCOUNT_JSON (Play service account JSON key)
  --aws-deploy-role-arn <arn>    AWS_DEPLOY_ROLE_ARN (this app's GitHub deploy role)
  --aws-region <region>          AWS_REGION repo variable
  --play-track <track>           PLAY_TRACK repo variable (workflows default to alpha)
  --play-release-status <status> PLAY_RELEASE_STATUS repo variable (workflows default to completed)
  --all-shared                   Shorthand for every shared value found in the config file

Defaults for the shared values can live in $CONFIG,
outside every repo, as shell assignments:

  DEBUG_KEYSTORE="C:\\path\\to\\debug.keystore"
  UPLOAD_KEYSTORE="C:\\path\\to\\play-upload.keystore"
  PLAY_SERVICE_ACCOUNT="C:\\path\\to\\play-service-account.json"
  AWS_REGION="us-east-1"

The upload keystore password is read from ANDROID_UPLOAD_KEYSTORE_PASSWORD if set, otherwise asked for.
USAGE
}

to_unix_path() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -u "$1"; else printf '%s' "$1"; fi
}

require_file() {
  local path
  path="$(to_unix_path "$1")"
  [ -f "$path" ] || { echo "Not a file: $1" >&2; exit 1; }
  printf '%s' "$path"
}

[ $# -ge 1 ] || { usage; exit 1; }
case "$1" in -h|--help) usage; exit 0 ;; esac
REPO="$1"; shift

DEBUG_KEYSTORE="" UPLOAD_KEYSTORE="" PLAY_SERVICE_ACCOUNT="" AWS_REGION=""
if [ -f "$CONFIG" ]; then
  . "$CONFIG"
fi
CONFIG_DEBUG_KEYSTORE="$DEBUG_KEYSTORE" CONFIG_UPLOAD_KEYSTORE="$UPLOAD_KEYSTORE"
CONFIG_PLAY_SERVICE_ACCOUNT="$PLAY_SERVICE_ACCOUNT" CONFIG_AWS_REGION="$AWS_REGION"
DEBUG_KEYSTORE="" UPLOAD_KEYSTORE="" PLAY_SERVICE_ACCOUNT="" AWS_REGION=""
UPLOAD_PASSWORD=false DEPLOY_ROLE_ARN="" PLAY_TRACK="" PLAY_RELEASE_STATUS=""

while [ $# -gt 0 ]; do
  case "$1" in
    --debug-keystore) DEBUG_KEYSTORE="$2"; shift 2 ;;
    --upload-keystore) UPLOAD_KEYSTORE="$2"; shift 2 ;;
    --upload-password) UPLOAD_PASSWORD=true; shift ;;
    --play-service-account) PLAY_SERVICE_ACCOUNT="$2"; shift 2 ;;
    --aws-deploy-role-arn) DEPLOY_ROLE_ARN="$2"; shift 2 ;;
    --aws-region) AWS_REGION="$2"; shift 2 ;;
    --play-track) PLAY_TRACK="$2"; shift 2 ;;
    --play-release-status) PLAY_RELEASE_STATUS="$2"; shift 2 ;;
    --all-shared)
      DEBUG_KEYSTORE="${DEBUG_KEYSTORE:-$CONFIG_DEBUG_KEYSTORE}"
      UPLOAD_KEYSTORE="${UPLOAD_KEYSTORE:-$CONFIG_UPLOAD_KEYSTORE}"
      PLAY_SERVICE_ACCOUNT="${PLAY_SERVICE_ACCOUNT:-$CONFIG_PLAY_SERVICE_ACCOUNT}"
      AWS_REGION="${AWS_REGION:-$CONFIG_AWS_REGION}"
      if [ -n "$CONFIG_UPLOAD_KEYSTORE" ]; then UPLOAD_PASSWORD=true; fi
      shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage; exit 1 ;;
  esac
done

command -v gh >/dev/null || { echo "The GitHub CLI (gh) is not installed." >&2; exit 1; }
echo "Signed in to GitHub as $(gh api user --jq .login)."
gh repo view "$REPO" --json nameWithOwner >/dev/null || {
  echo "Can't reach $REPO. If it belongs to your other account, run: gh auth switch" >&2
  exit 1
}

set_names=() skipped=()

if [ -n "$DEBUG_KEYSTORE" ]; then
  file="$(require_file "$DEBUG_KEYSTORE")"
  base64 -w0 "$file" | gh secret set ANDROID_DEBUG_KEYSTORE --repo "$REPO"
  set_names+=(ANDROID_DEBUG_KEYSTORE)
else skipped+=(ANDROID_DEBUG_KEYSTORE); fi

if [ -n "$UPLOAD_KEYSTORE" ]; then
  file="$(require_file "$UPLOAD_KEYSTORE")"
  base64 -w0 "$file" | gh secret set ANDROID_UPLOAD_KEYSTORE --repo "$REPO"
  set_names+=(ANDROID_UPLOAD_KEYSTORE)
else skipped+=(ANDROID_UPLOAD_KEYSTORE); fi

if [ "$UPLOAD_PASSWORD" = true ]; then
  password="${ANDROID_UPLOAD_KEYSTORE_PASSWORD:-}"
  if [ -z "$password" ]; then
    read -r -s -p "Play upload keystore password: " password; echo
  fi
  [ -n "$password" ] || { echo "No password given." >&2; exit 1; }
  printf '%s' "$password" | gh secret set ANDROID_UPLOAD_KEYSTORE_PASSWORD --repo "$REPO"
  unset password
  set_names+=(ANDROID_UPLOAD_KEYSTORE_PASSWORD)
else skipped+=(ANDROID_UPLOAD_KEYSTORE_PASSWORD); fi

if [ -n "$PLAY_SERVICE_ACCOUNT" ]; then
  file="$(require_file "$PLAY_SERVICE_ACCOUNT")"
  gh secret set PLAY_SERVICE_ACCOUNT_JSON --repo "$REPO" < "$file"
  set_names+=(PLAY_SERVICE_ACCOUNT_JSON)
else skipped+=(PLAY_SERVICE_ACCOUNT_JSON); fi

if [ -n "$DEPLOY_ROLE_ARN" ]; then
  printf '%s' "$DEPLOY_ROLE_ARN" | gh secret set AWS_DEPLOY_ROLE_ARN --repo "$REPO"
  set_names+=(AWS_DEPLOY_ROLE_ARN)
else skipped+=(AWS_DEPLOY_ROLE_ARN); fi

set_variable() {
  gh variable set "$1" --repo "$REPO" --body "$2"
  set_names+=("$1 (variable)")
}
if [ -n "$AWS_REGION" ]; then set_variable AWS_REGION "$AWS_REGION"; else skipped+=("AWS_REGION (variable)"); fi
if [ -n "$PLAY_TRACK" ]; then set_variable PLAY_TRACK "$PLAY_TRACK"; fi
if [ -n "$PLAY_RELEASE_STATUS" ]; then set_variable PLAY_RELEASE_STATUS "$PLAY_RELEASE_STATUS"; fi

echo
echo "Set on $REPO: ${set_names[*]:-nothing}"
echo "Skipped: ${skipped[*]:-nothing}"
