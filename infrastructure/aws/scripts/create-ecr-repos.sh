#!/usr/bin/env bash
# Create the 7 private ECR repositories (idempotent).
#  - immutable tags (a commit-SHA tag can never be overwritten)
#  - scan on push
#  - lifecycle: keep the 30 most recent images (rollback targets), expire untagged after 7 days
# Usage: AWS_REGION=ap-southeast-1 ./create-ecr-repos.sh
set -euo pipefail
. "$(dirname "$0")/../../../jenkins/scripts/lib.sh"
require aws jq

POLICY='{"rules":[
 {"rulePriority":1,"description":"expire untagged after 7 days","selection":{"tagStatus":"untagged","countType":"sinceImagePushed","countUnit":"days","countNumber":7},"action":{"type":"expire"}},
 {"rulePriority":2,"description":"keep last 30 images","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":30},"action":{"type":"expire"}}]}'

for svc in $(all_services); do
  repo="$(svc_field "$svc" .ecr)"
  if aws ecr describe-repositories --repository-names "$repo" >/dev/null 2>&1; then
    log "exists: $repo"
  else
    aws ecr create-repository --repository-name "$repo" \
      --image-tag-mutability IMMUTABLE \
      --image-scanning-configuration scanOnPush=true \
      --encryption-configuration encryptionType=AES256 \
      --tags Key=project,Value=swiftdrop Key=env,Value="$DEPLOY_ENV" >/dev/null
    log "created: $repo"
  fi
  aws ecr put-lifecycle-policy --repository-name "$repo" --lifecycle-policy-text "$POLICY" >/dev/null
done
log "ECR repositories ready in $AWS_REGION"
