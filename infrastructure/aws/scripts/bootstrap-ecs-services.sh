#!/usr/bin/env bash
# One-time bootstrap: log groups, task definitions, Cloud Map discovery and ECS services.
# Prerequisites (created once, e.g. by the console or IaC - see docs/deployment/CICD.md):
#   VPC + subnets, ECS cluster, security groups, ALB + target groups, Cloud Map private DNS
#   namespace, IAM roles, Secrets Manager secret, images already pushed to ECR (IMAGE_TAG).
# Usage: IMAGE_TAG=<sha> ./bootstrap-ecs-services.sh <env-file>
# Env-file must also define: SUBNET_IDS (comma list), SERVICE_SG_ID, CLOUDMAP_NAMESPACE_ID,
#   TG_ARN_API_GATEWAY, TG_ARN_FRONTEND  (+ everything render-task-definitions.sh needs).
set -euo pipefail
ENV_FILE="${1:?env file}"
set -a; . "$ENV_FILE"; set +a
. "$(dirname "$0")/../../../jenkins/scripts/lib.sh"
require aws jq
: "${SUBNET_IDS:?}" "${SERVICE_SG_ID:?}" "${CLOUDMAP_NAMESPACE_ID:?}"
OUT="$(mktemp -d)"
"$(dirname "$0")/render-task-definitions.sh" "$ENV_FILE" "$OUT"

for svc in $(all_services); do
  lg="/ecs/swiftdrop-${DEPLOY_ENV}/${svc}"
  aws logs create-log-group --log-group-name "$lg" 2>/dev/null || true
  aws logs put-retention-policy --log-group-name "$lg" --retention-in-days "${LOG_RETENTION_DAYS:-30}"

  td="$(aws ecs register-task-definition --cli-input-json "file://$OUT/$svc.json" \
        --query 'taskDefinition.taskDefinitionArn' --output text)"
  ecs_svc="$(ecs_service_name "$svc")"
  if aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ecs_svc" \
       --query 'services[?status==`ACTIVE`].serviceName' --output text | grep -q .; then
    log "service exists, skipping creation: $ecs_svc"; continue
  fi

  # Service discovery: <svc>.swiftdrop.<env>.local style name inside the namespace
  sd_arn="$(aws servicediscovery create-service --name "$svc" \
      --dns-config "NamespaceId=$CLOUDMAP_NAMESPACE_ID,DnsRecords=[{Type=A,TTL=10}]" \
      --health-check-custom-config FailureThreshold=1 --query 'Service.Arn' --output text)"

  lb_args=()
  if [ "$(svc_field "$svc" .alb)" = "true" ]; then
    var="TG_ARN_$(echo "$svc" | tr 'a-z-' 'A-Z_')"
    lb_args=(--load-balancers "targetGroupArn=${!var:?$var not set},containerName=$svc,containerPort=$(svc_field "$svc" .port)")
  fi

  aws ecs create-service --cluster "$ECS_CLUSTER" --service-name "$ecs_svc" \
    --task-definition "$td" --desired-count "${DESIRED_COUNT:-1}" --launch-type FARGATE \
    --platform-version LATEST \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_IDS],securityGroups=[$SERVICE_SG_ID],assignPublicIp=${ASSIGN_PUBLIC_IP:-DISABLED}}" \
    --service-registries "registryArn=$sd_arn" \
    --deployment-configuration "minimumHealthyPercent=100,maximumPercent=200,deploymentCircuitBreaker={enable=true,rollback=true}" \
    --health-check-grace-period-seconds "$([ "$(svc_field "$svc" .alb)" = "true" ] && echo 120 || echo 0)" \
    --enable-execute-command \
    "${lb_args[@]}" --query 'service.serviceName' --output text
  log "created ECS service $ecs_svc"
done
log "Bootstrap done. Wait for services to stabilise:  aws ecs wait services-stable --cluster $ECS_CLUSTER --services <names>"
