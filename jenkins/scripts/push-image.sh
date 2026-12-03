#!/usr/bin/env bash
# Push one image to ECR (immutable tag) and verify it is present.
# Usage: push-image.sh <service> <image-tag> <ecr-registry-host>
# Appends a record to $IMAGES_FILE (default build/images.jsonl).
. "$(dirname "$0")/lib.sh"
require jq docker aws

SVC="${1:?service}"; TAG="${2:?tag}"; REGISTRY="${3:?registry}"
ECR_REPO="$(svc_field "$SVC" .ecr)"
URI="$REGISTRY/$ECR_REPO:$TAG"
IMAGES_FILE="${IMAGES_FILE:-build/images.jsonl}"; mkdir -p "$(dirname "$IMAGES_FILE")"

if aws ecr describe-images --repository-name "$ECR_REPO" --image-ids imageTag="$TAG" >/dev/null 2>&1; then
  log "$URI already exists in ECR (tags are immutable) - reusing it"
else
  docker tag "$ECR_REPO:$TAG" "$URI"
  log "Pushing $URI"
  docker push "$URI"
fi

DIGEST="$(aws ecr describe-images --repository-name "$ECR_REPO" --image-ids imageTag="$TAG" \
          --query 'imageDetails[0].imageDigest' --output text)" || fail "image $URI not found after push"
[ -n "$DIGEST" ] && [ "$DIGEST" != "None" ] || fail "image $URI not found after push"
log "Verified in ECR: $URI ($DIGEST)"
jq -nc --arg s "$SVC" --arg u "$URI" --arg d "$DIGEST" --arg c "${GIT_COMMIT_FULL:-$TAG}" \
  '{service:$s, image:$u, digest:$d, commit:$c}' >> "$IMAGES_FILE"
