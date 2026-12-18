#!/usr/bin/env bash
# Wipes one user's data from every app and deletes them from every Cognito pool in the account.
set -euo pipefail

usage() {
  cat <<USAGE
Usage: scripts/wipe-user.sh <email> [--dry-run]

Finds every user with this email in every Cognito user pool, then runs that pool's
account deletion Lambda, which purges the user from every app and deletes the user:

  shared pool (SSM /core/auth/user-pool-id)  account-deletion (runs every app's registered purger)
  any other pool named <prefix>-users         <prefix>-account-deletion (an app's own dev pool)

The email must be listed in USER_WIPE_ALLOWED_EMAILS (comma or newline separated),
which the "Wipe user" workflow reads from the repo variable of the same name.
--dry-run lists the users, pools, groups and deletion Lambdas and changes nothing.
Needs the AWS CLI and jq, signed in to the account.
USAGE
}

[ "$#" -ge 1 ] && [ "$#" -le 2 ] || { usage >&2; exit 1; }
email="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"
dry_run=false
if [ "$#" -eq 2 ]; then
  [ "$2" = "--dry-run" ] || { usage >&2; exit 1; }
  dry_run=true
fi
requested_by="${USER_WIPE_REQUESTED_BY:-$(whoami)}"

[ -n "${USER_WIPE_ALLOWED_EMAILS:-}" ] || { echo "USER_WIPE_ALLOWED_EMAILS is not set, so no email is allowed." >&2; exit 1; }
allowed="$(printf '%s' "$USER_WIPE_ALLOWED_EMAILS" | tr ',' '\n' | tr -d ' \r' | tr '[:upper:]' '[:lower:]')"
if ! printf '%s\n' "$allowed" | grep -qxF -- "$email"; then
  echo "$email is not in USER_WIPE_ALLOWED_EMAILS. Nothing was touched." >&2
  exit 1
fi

shared_pool_id="$(aws ssm get-parameter --name /core/auth/user-pool-id --query Parameter.Value --output text)"

deletion_function_for() {
  local pool_id="$1" pool_name="$2"
  if [ "$pool_id" = "$shared_pool_id" ]; then
    echo "account-deletion"
  elif [[ "$pool_name" == *-users ]]; then
    echo "${pool_name%-users}-account-deletion"
  else
    echo ""
  fi
}

# Every target is resolved and checked before anything is deleted.
targets=()
missing=()
while IFS=$'\t' read -r pool_id pool_name; do
  users="$(aws cognito-idp list-users --user-pool-id "$pool_id" --filter "email = \"$email\"" \
    --query 'Users[].[Username, Attributes[?Name==`sub`].Value | [0], UserStatus, UserCreateDate]' --output text)"
  [ -n "$users" ] || continue
  fn="$(deletion_function_for "$pool_id" "$pool_name")"
  if [ -z "$fn" ] || ! aws lambda get-function-configuration --function-name "$fn" >/dev/null 2>&1; then
    missing+=("$pool_name (expected Lambda: ${fn:-none, pool name has no -users suffix})")
  fi
  while IFS=$'\t' read -r username sub status created; do
    groups="$(aws cognito-idp admin-list-groups-for-user --user-pool-id "$pool_id" --username "$username" \
      --query 'join(`, `, Groups[].GroupName)' --output text)"
    echo "Found in $pool_name ($pool_id): sub $sub, status $status, created $created, groups: ${groups:-none}. Deletion Lambda: ${fn:-none}"
    targets+=("$pool_name"$'\t'"$fn"$'\t'"$sub")
  done <<< "$users"
done < <(aws cognito-idp list-user-pools --max-results 60 --query 'UserPools[].[Id, Name]' --output text)

if [ "${#targets[@]}" -eq 0 ]; then
  echo "No user with email $email in any user pool. Nothing to wipe."
  exit 0
fi

if [ "${#missing[@]}" -gt 0 ]; then
  printf 'No account deletion Lambda for: %s\n' "${missing[@]}" >&2
  echo "Nothing was deleted." >&2
  exit 1
fi

echo "Apps the shared account-deletion Lambda purges (SSM /core/account-deletion/purgers):"
aws ssm get-parameters-by-path --path /core/account-deletion/purgers \
  --query 'Parameters[].[Name, Value]' --output text | sed 's|^/core/account-deletion/purgers/|  |'

if [ "$dry_run" = true ]; then
  echo "Dry run: nothing was deleted."
  exit 0
fi

failed=0
for target in "${targets[@]}"; do
  IFS=$'\t' read -r pool_name fn sub <<< "$target"
  payload="$(jq -cn --arg sub "$sub" --arg by "$requested_by" '{sub: $sub, requestedBy: $by}')"
  result_file="$(mktemp)"
  invoke="$(aws lambda invoke --function-name "$fn" --cli-binary-format raw-in-base64-out \
    --payload "$payload" "$result_file")"
  echo "$pool_name, $fn: $(jq -c . "$result_file")"
  if jq -e '.FunctionError' <<< "$invoke" >/dev/null || ! jq -e '.deleted == true' "$result_file" >/dev/null; then
    failed=1
  fi
  rm -f "$result_file"
done

if [ "$failed" -eq 1 ]; then
  echo "At least one deletion failed; see above. The Cognito user stays in any pool whose purge failed, so a re-run is safe." >&2
  exit 1
fi
echo "Wiped every user with email $email."
