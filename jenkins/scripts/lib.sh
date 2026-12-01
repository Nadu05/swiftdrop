#!/usr/bin/env bash
# Shared helpers for SwiftDrop CI/CD scripts. Source this file; do not execute it.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVICES_JSON="${SERVICES_JSON:-$REPO_ROOT/infrastructure/aws/services.json}"

DEPLOY_ENV="${DEPLOY_ENV:-dev}"
AWS_REGION="${AWS_REGION:-ap-southeast-1}"
ECS_CLUSTER="${ECS_CLUSTER:-swiftdrop-${DEPLOY_ENV}}"
export AWS_DEFAULT_REGION="$AWS_REGION"

log()  { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
fail() { printf '[ERROR] %s\n' "$*" >&2; exit 1; }

require() { for c in "$@"; do command -v "$c" >/dev/null 2>&1 || fail "required tool not found: $c"; done; }

# All service names, ordered by deployOrder
all_services() { jq -r '.services | sort_by(.deployOrder)[] | .name' "$SERVICES_JSON"; }

# svc_field <service> <jq-expression-on-service>
svc_field() { jq -r --arg n "$1" '.services[] | select(.name==$n) | '"$2" "$SERVICES_JSON"; }

ecs_service_name() { echo "swiftdrop-${DEPLOY_ENV}-$1"; }
