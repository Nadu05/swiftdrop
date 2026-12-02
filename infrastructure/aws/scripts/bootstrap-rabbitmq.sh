#!/usr/bin/env bash
# Self-hosted RabbitMQ on ECS Fargate with persistent EFS storage (single instance).
# Run AFTER the cluster, subnets, SERVICE_SG_ID and the Cloud Map namespace exist, and
# BEFORE bootstrap-ecs-services.sh (the app services need RABBITMQ_HOST=rabbitmq.swiftdrop.local).
#
# Usage: ./bootstrap-rabbitmq.sh <env-file>
# Env-file needs: the usual AWS_REGION, DEPLOY_ENV, ECS_CLUSTER, SUBNET_IDS (comma list),
#   SERVICE_SG_ID, CLOUDMAP_NAMESPACE_ID, EXEC_ROLE_ARN, TASK_ROLE_ARN, SECRET_ARN, VPC_ID,
#   RABBITMQ_USER. The password comes from Secrets Manager key RABBITMQ_PASSWORD.
# Design notes:
#   * RABBITMQ_NODENAME is pinned to rabbit@localhost so the data directory on EFS stays valid
#     when Fargate gives the task a new hostname/IP after a restart.
#   * Exactly one task (min healthy 0 / max 100): two brokers must never share one data dir.
#     A restart therefore causes a short messaging outage; services reconnect automatically.
#   * Ports 5672/15672 are reachable only from SERVICE_SG_ID - never from the internet.
set -euo pipefail
ENV_FILE="${1:?env file}"
set -a; . "$ENV_FILE"; set +a
. "$(dirname "$0")/../../../jenkins/scripts/lib.sh"
require aws jq
: "${VPC_ID:?}" "${SUBNET_IDS:?}" "${SERVICE_SG_ID:?}" "${CLOUDMAP_NAMESPACE_ID:?}" \
  "${EXEC_ROLE_ARN:?}" "${TASK_ROLE_ARN:?}" "${SECRET_ARN:?}" "${RABBITMQ_USER:?}"
NAME="swiftdrop-${DEPLOY_ENV}-rabbitmq"
IMAGE="${RABBITMQ_IMAGE:-rabbitmq:3.13-management-alpine}"   # public image; mirror into ECR for production

# ---- EFS ---------------------------------------------------------------
EFS_SG="$(aws ec2 create-security-group --group-name "$NAME-efs" --description "EFS for RabbitMQ" \
          --vpc-id "$VPC_ID" --query GroupId --output text 2>/dev/null || \
          aws ec2 describe-security-groups --filters Name=group-name,Values="$NAME-efs" Name=vpc-id,Values="$VPC_ID" \
          --query 'SecurityGroups[0].GroupId' --output text)"
aws ec2 authorize-security-group-ingress --group-id "$EFS_SG" --protocol tcp --port 2049 \
  --source-group "$SERVICE_SG_ID" >/dev/null 2>&1 || true

FS_ID="$(aws efs describe-file-systems --query "FileSystems[?Name=='$NAME'].FileSystemId | [0]" --output text)"
if [ "$FS_ID" = "None" ] || [ -z "$FS_ID" ]; then
  FS_ID="$(aws efs create-file-system --encrypted --performance-mode generalPurpose \
           --tags Key=Name,Value="$NAME" --query FileSystemId --output text)"
  log "created EFS $FS_ID"
  until [ "$(aws efs describe-file-systems --file-system-id "$FS_ID" --query 'FileSystems[0].LifeCycleState' --output text)" = "available" ]; do sleep 5; done
  for s in $(echo "$SUBNET_IDS" | tr ',' ' '); do
    aws efs create-mount-target --file-system-id "$FS_ID" --subnet-id "$s" --security-groups "$EFS_SG" >/dev/null
  done
fi
AP_ID="$(aws efs describe-access-points --file-system-id "$FS_ID" --query 'AccessPoints[0].AccessPointId' --output text)"
if [ "$AP_ID" = "None" ] || [ -z "$AP_ID" ]; then
  AP_ID="$(aws efs create-access-point --file-system-id "$FS_ID" \
    --posix-user Uid=999,Gid=999 \
    --root-directory 'Path=/rabbitmq,CreationInfo={OwnerUid=999,OwnerGid=999,Permissions=750}' \
    --query AccessPointId --output text)"
fi
log "EFS $FS_ID access point $AP_ID"

# ---- Log group + task definition --------------------------------------
LG="/ecs/swiftdrop-${DEPLOY_ENV}/rabbitmq"
aws logs create-log-group --log-group-name "$LG" 2>/dev/null || true
aws logs put-retention-policy --log-group-name "$LG" --retention-in-days "${LOG_RETENTION_DAYS:-30}"

TD_JSON="$(jq -n --arg fam "$NAME" --arg img "$IMAGE" --arg exec "$EXEC_ROLE_ARN" --arg task "$TASK_ROLE_ARN" \
  --arg user "$RABBITMQ_USER" --arg sec "$SECRET_ARN:RABBITMQ_PASSWORD::" --arg fs "$FS_ID" --arg ap "$AP_ID" \
  --arg lg "$LG" --arg region "$AWS_REGION" '
  { family:$fam, networkMode:"awsvpc", requiresCompatibilities:["FARGATE"], cpu:"512", memory:"1024",
    executionRoleArn:$exec, taskRoleArn:$task,
    volumes:[{name:"rabbitmq-data", efsVolumeConfiguration:{fileSystemId:$fs, transitEncryption:"ENABLED",
              authorizationConfig:{accessPointId:$ap, iam:"ENABLED"}}}],
    containerDefinitions:[{
      name:"rabbitmq", image:$img, essential:true,
      portMappings:[{containerPort:5672},{containerPort:15672}],
      environment:[{name:"RABBITMQ_DEFAULT_USER",value:$user},{name:"RABBITMQ_NODENAME",value:"rabbit@localhost"}],
      secrets:[{name:"RABBITMQ_DEFAULT_PASS",valueFrom:$sec}],
      mountPoints:[{sourceVolume:"rabbitmq-data", containerPath:"/var/lib/rabbitmq"}],
      healthCheck:{command:["CMD-SHELL","rabbitmq-diagnostics -q ping"],interval:30,timeout:10,retries:5,startPeriod:60},
      logConfiguration:{logDriver:"awslogs",options:{"awslogs-group":$lg,"awslogs-region":$region,"awslogs-stream-prefix":"ecs"}}
    }]}')"
TD="$(aws ecs register-task-definition --cli-input-json "$TD_JSON" --query 'taskDefinition.taskDefinitionArn' --output text)"
log "registered $TD"

# ---- Service with Cloud Map name rabbitmq.<namespace> ------------------
if aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$NAME" \
     --query 'services[?status==`ACTIVE`].serviceName' --output text | grep -q .; then
  aws ecs update-service --cluster "$ECS_CLUSTER" --service "$NAME" --task-definition "$TD" >/dev/null
  log "updated existing service $NAME"
else
  SD_ARN="$(aws servicediscovery create-service --name rabbitmq \
    --dns-config "NamespaceId=$CLOUDMAP_NAMESPACE_ID,DnsRecords=[{Type=A,TTL=10}]" \
    --health-check-custom-config FailureThreshold=1 --query 'Service.Arn' --output text)"
  aws ecs create-service --cluster "$ECS_CLUSTER" --service-name "$NAME" --task-definition "$TD" \
    --desired-count 1 --launch-type FARGATE --platform-version LATEST \
    --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_IDS],securityGroups=[$SERVICE_SG_ID],assignPublicIp=${ASSIGN_PUBLIC_IP:-DISABLED}}" \
    --service-registries "registryArn=$SD_ARN" \
    --deployment-configuration "minimumHealthyPercent=0,maximumPercent=100,deploymentCircuitBreaker={enable=true,rollback=true}" \
    --query 'service.serviceName' --output text
fi
aws ecs wait services-stable --cluster "$ECS_CLUSTER" --services "$NAME"
log "RabbitMQ is running. Apps connect to rabbitmq.swiftdrop.local:5672 (set RABBITMQ_HOST accordingly)."
