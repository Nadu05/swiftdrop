#!/usr/bin/env bash
# Build one service's Docker image, tagged with the immutable Git SHA.
# Usage: build-image.sh <service> <image-tag>
# Env  : FRONTEND_BUILD_ARGS="KEY=VAL KEY2=VAL2" (frontend only, NEXT_PUBLIC_* values)
. "$(dirname "$0")/lib.sh"
require jq docker

SVC="${1:?service}"; TAG="${2:?tag}"
PATH_="$(svc_field "$SVC" .path)"; ECR_REPO="$(svc_field "$SVC" .ecr)"
[ -n "$PATH_" ] || fail "unknown service: $SVC"

ARGS=()
if [ "$SVC" = "frontend" ]; then
  for kv in ${FRONTEND_BUILD_ARGS:-}; do ARGS+=(--build-arg "$kv"); done
fi

log "Building $ECR_REPO:$TAG from $PATH_"
DOCKER_BUILDKIT=1 docker build \
  "${ARGS[@]}" \
  --label "org.opencontainers.image.revision=${GIT_COMMIT_FULL:-$TAG}" \
  --label "org.opencontainers.image.source=https://github.com/Nadu05/swiftdrop" \
  -t "$ECR_REPO:$TAG" "$REPO_ROOT/$PATH_"
