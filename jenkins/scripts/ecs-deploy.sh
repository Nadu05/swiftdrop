#!/usr/bin/env bash
# Register a new task-definition revision with the new image and roll it out on ECS.
# Everything else (env, secrets, roles, network, health check, logging, CPU/memory) is
# copied from the task definition currently used by the service, so production
# configuration is never overwritten by a partial definition.
#
# Usage: ecs-deploy.sh <service> <image-uri>
# Writes the previous task definition ARN to build/rollback/<service>.prev
. "$(dirname "$0")/lib.sh"
require jq aws

SVC="${1:?service}"; IMAGE="${2:?image uri}"
ECS_SVC="$(ecs_service_name "$SVC")"
STATE_DIR="${ROLLBACK_DIR:-build/rollback}"; mkdir -p "$STATE_DIR"

CUR_TD="$(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SVC" \
          --query 'services[0].taskDefinition' --output text)"
{ [ -n "$CUR_TD" ] && [ "$CUR_TD" != "None" ]; } || fail "ECS service $ECS_SVC not found in cluster $ECS_CLUSTER"

CUR_JSON="$(aws ecs describe-task-definition --task-definition "$CUR_TD" --query taskDefinition)"
CUR_IMAGE="$(jq -r --arg c "$SVC" '.containerDefinitions[] | select(.name==$c) | .image' <<<"$CUR_JSON")"
[ -n "$CUR_IMAGE" ] || fail "container '$SVC' not found in $CUR_TD"

echo "$CUR_TD" > "$STATE_DIR/$SVC.prev"
echo "$CUR_IMAGE" > "$STATE_DIR/$SVC.prev.image"

if [ "$CUR_IMAGE" = "$IMAGE" ]; then
  log "$SVC already runs $IMAGE - nothing to deploy"
  exit 0
fi

NEW_JSON="$(jq --arg c "$SVC" --arg i "$IMAGE" '
  (.containerDefinitions[] | select(.name==$c) | .image) = $i
  | del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)' <<<"$CUR_JSON")"

NEW_TD="$(aws ecs register-task-definition --cli-input-json "$NEW_JSON" \
          --query 'taskDefinition.taskDefinitionArn' --output text)"
log "Registered $NEW_TD (previous: $CUR_TD)"
echo "$NEW_TD" > "$STATE_DIR/$SVC.new"

aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SVC" --task-definition "$NEW_TD" \
  --query 'service.serviceName' --output text >/dev/null
log "Waiting for $ECS_SVC to become stable (rolling deployment)..."
aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SVC" || {
  log "Service did not stabilise"; exit 1; }

# 'stable' can also mean a circuit-breaker rolled back to the old revision. Verify the new one is live.
STATE="$(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SVC" \
         --query "services[0].deployments[?status=='PRIMARY'] | [0].[taskDefinition,rolloutState]" --output text)"
PRIMARY_TD="$(echo "$STATE" | awk '{print $1}')"; ROLLOUT="$(echo "$STATE" | awk '{print $2}')"
if [ "$PRIMARY_TD" != "$NEW_TD" ] || [ "$ROLLOUT" != "COMPLETED" ]; then
  log "Deployment ended with primary=$PRIMARY_TD rollout=$ROLLOUT (expected $NEW_TD / COMPLETED)"
  exit 1
fi
log "$SVC deployed: $IMAGE"
