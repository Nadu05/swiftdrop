#!/usr/bin/env bash
# Restore the previous known-good task definition for a service and verify it is healthy.
# Usage: ecs-rollback.sh <service>
# Needs build/rollback/<service>.prev written by ecs-deploy.sh. Old images stay in ECR
# (lifecycle policy only expires untagged / very old images).
. "$(dirname "$0")/lib.sh"
require jq aws

SVC="${1:?service}"
ECS_SVC="$(ecs_service_name "$SVC")"
STATE_DIR="${ROLLBACK_DIR:-build/rollback}"
PREV_FILE="$STATE_DIR/$SVC.prev"
[ -f "$PREV_FILE" ] || fail "no previous task definition recorded for $SVC - cannot roll back automatically"
PREV_TD="$(cat "$PREV_FILE")"

log "Capturing failure details for $ECS_SVC"
mkdir -p build/diagnostics
aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SVC" \
  --query 'services[0].{events:events[:15],deployments:deployments,running:runningCount,desired:desiredCount}' \
  > "build/diagnostics/$SVC-service.json" || true
aws ecs list-tasks --cluster "$ECS_CLUSTER" --service-name "$ECS_SVC" --desired-status STOPPED --max-items 5 \
  --query 'taskArns' --output text 2>/dev/null | tr '\t' '\n' | sed '/^$/d' | while read -r t; do
    aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$t" \
      --query 'tasks[0].{stopped:stoppedReason,containers:containers[].{n:name,reason:reason,exit:exitCode}}' \
      >> "build/diagnostics/$SVC-stopped-tasks.json" || true
  done

log "Rolling $ECS_SVC back to $PREV_TD"
aws ecs update-service --cluster "$ECS_CLUSTER" --service "$ECS_SVC" --task-definition "$PREV_TD" \
  --force-new-deployment --query 'service.serviceName' --output text >/dev/null
aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$ECS_SVC" || fail "rollback of $SVC did not stabilise"

read -r RUN DES < <(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SVC" \
                    --query 'services[0].[runningCount,desiredCount]' --output text)
[ "$RUN" = "$DES" ] && [ "$RUN" -gt 0 ] || fail "after rollback $SVC runs $RUN/$DES tasks"
log "Rollback complete: $SVC is running the previous revision ($RUN/$DES tasks)"
