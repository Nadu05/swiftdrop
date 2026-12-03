#!/usr/bin/env bash
# Post-deployment verification. ECS "accepted the update" is NOT treated as success.
# Usage: verify-health.sh <service> [<service> ...]
# Checks per service: running == desired > 0, PRIMARY deployment COMPLETED, no PENDING task.
# Optional HTTP probes (set in the environment file): GATEWAY_HEALTH_URL, FRONTEND_URL.
. "$(dirname "$0")/lib.sh"
require jq aws

rc=0
for SVC in "$@"; do
  ECS_SVC="$(ecs_service_name "$SVC")"
  read -r RUN DES PEND ROLL < <(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SVC" \
    --query "services[0].[runningCount,desiredCount,pendingCount,deployments[?status=='PRIMARY'] | [0].rolloutState]" --output text)
  if [ "$RUN" = "$DES" ] && [ "$RUN" -gt 0 ] && [ "$PEND" = "0" ] && [ "$ROLL" = "COMPLETED" ]; then
    log "OK   $SVC running=$RUN desired=$DES rollout=$ROLL"
  else
    log "FAIL $SVC running=$RUN desired=$DES pending=$PEND rollout=$ROLL"; rc=1
  fi
done

probe() { # name url
  [ -z "${2:-}" ] && { log "SKIP $1 probe (URL not configured)"; return 0; }
  for i in $(seq 1 10); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$2" || true)"
    [ "$code" = "200" ] && { log "OK   $1 $2 -> 200"; return 0; }
    sleep 6
  done
  log "FAIL $1 $2 -> $code"; return 1
}
probe "api-gateway health" "${GATEWAY_HEALTH_URL:-}" || rc=1
probe "frontend"           "${FRONTEND_URL:-}"       || rc=1
exit $rc
