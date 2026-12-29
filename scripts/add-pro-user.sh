#!/usr/bin/env bash
# Adds the shared-pool user with this email to the pro group.
set -euo pipefail

[ "$#" -eq 1 ] || { echo "Usage: scripts/add-pro-user.sh <email>" >&2; exit 1; }
email="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')"

pool_id="$(aws ssm get-parameter --name /core/auth/user-pool-id --query Parameter.Value --output text)"
pro_group="$(aws ssm get-parameter --name /core/auth/pro-group --query Parameter.Value --output text)"

users="$(aws cognito-idp list-users --user-pool-id "$pool_id" --filter "email = \"$email\"" \
  --query 'Users[].[Username, UserStatus, UserCreateDate]' --output text)"

if [ -z "$users" ]; then
  echo "No user with email $email in the shared pool. Nothing was changed." >&2
  exit 1
fi

if [ "$(wc -l <<< "$users")" -ne 1 ]; then
  echo "More than one user has email $email in the shared pool. Nothing was changed:" >&2
  printf '%s\n' "$users" >&2
  exit 1
fi

IFS=$'\t' read -r username status created <<< "$users"
groups_for() {
  aws cognito-idp admin-list-groups-for-user --user-pool-id "$pool_id" --username "$username" \
    --query 'join(`, `, Groups[].GroupName)' --output text
}

before="$(groups_for)"
echo "Found $username: status $status, created $created, groups: ${before:-none}"

if [[ ", $before, " == *", $pro_group, "* ]]; then
  echo "Already in $pro_group. Nothing was changed."
  exit 0
fi

aws cognito-idp admin-add-user-to-group --user-pool-id "$pool_id" --username "$username" --group-name "$pro_group"
echo "Added to $pro_group. Groups now: $(groups_for)"
