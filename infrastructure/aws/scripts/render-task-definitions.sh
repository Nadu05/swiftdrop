#!/usr/bin/env bash
# Render one ECS (Fargate) task definition per service from services.json.
# Usage: IMAGE_TAG=<sha> ./render-task-definitions.sh <env-file> <out-dir>
# Required (from env-file or shell): AWS_ACCOUNT_ID, AWS_REGION, DEPLOY_ENV,
#   EXEC_ROLE_ARN, TASK_ROLE_ARN, SECRET_ARN (Secrets Manager JSON secret, full ARN)
# Nothing secret is rendered: secrets are referenced via Secrets Manager 'valueFrom'.
set -euo pipefail
ENV_FILE="${1:?env file}"; OUT="${2:?output dir}"
set -a; . "$ENV_FILE"; set +a
. "$(dirname "$0")/../../../jenkins/scripts/lib.sh"
require jq
: "${AWS_ACCOUNT_ID:?}" "${EXEC_ROLE_ARN:?}" "${TASK_ROLE_ARN:?}" "${SECRET_ARN:?}" "${IMAGE_TAG:?}"
mkdir -p "$OUT"
REGISTRY="$AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com"

for svc in $(all_services); do
  profile="$(svc_field "$svc" .profile)"
  # variable names: profile + service specific
  env_names="$(jq -r --arg n "$svc" --arg p "$profile" '[(.profiles[$p].env[]), (.services[]|select(.name==$n)|.env[])] | unique | .[]' "$SERVICES_JSON")"
  sec_names="$(jq -r --arg n "$svc" --arg p "$profile" '[(.profiles[$p].secrets[]), (.services[]|select(.name==$n)|.secrets[])] | unique | .[]' "$SERVICES_JSON")"

  env_json="$(jq -c --arg n "$svc" '.services[]|select(.name==$n)|.staticEnv|to_entries|map({name:.key,value:.value})' "$SERVICES_JSON")"
  for v in $env_names; do
    [ -n "${!v+x}" ] || fail "variable $v (needed by $svc) is not set in $ENV_FILE"
    env_json="$(jq -c --arg k "$v" --arg val "${!v}" '. + [{name:$k,value:$val}]' <<<"$env_json")"
  done
  sec_json="[]"
  for v in $sec_names; do
    sec_json="$(jq -c --arg k "$v" --arg arn "$SECRET_ARN:$v::" '. + [{name:$k,valueFrom:$arn}]' <<<"$sec_json")"
  done

  family="swiftdrop-${DEPLOY_ENV}-${svc}"
  jq -n \
    --arg family "$family" --arg svc "$svc" \
    --arg image "$REGISTRY/$(svc_field "$svc" .ecr):$IMAGE_TAG" \
    --argjson port "$(svc_field "$svc" .port)" \
    --arg cpu "$(svc_field "$svc" .cpu)" --arg mem "$(svc_field "$svc" .memory)" \
    --arg hp "$(svc_field "$svc" .healthPath)" \
    --arg exec "$EXEC_ROLE_ARN" --arg task "$TASK_ROLE_ARN" \
    --arg lg "/ecs/swiftdrop-${DEPLOY_ENV}/${svc}" --arg region "$AWS_REGION" \
    --argjson env "$env_json" --argjson sec "$sec_json" '
    {
      family:$family, networkMode:"awsvpc", requiresCompatibilities:["FARGATE"],
      cpu:$cpu, memory:$mem, executionRoleArn:$exec, taskRoleArn:$task,
      runtimePlatform:{operatingSystemFamily:"LINUX", cpuArchitecture:"X86_64"},
      containerDefinitions:[{
        name:$svc, image:$image, essential:true,
        portMappings:[{containerPort:$port, protocol:"tcp"}],
        environment:$env, secrets:$sec,
        healthCheck:{
          command:["CMD-SHELL", (if $svc=="frontend"
                    then "wget -qO- http://127.0.0.1:\($port)\($hp) >/dev/null 2>&1 || exit 1"
                    else "curl -fsS http://localhost:\($port)\($hp) || exit 1" end)],
          interval:30, timeout:5, retries:3, startPeriod:90
        },
        logConfiguration:{logDriver:"awslogs", options:{
          "awslogs-group":$lg, "awslogs-region":$region, "awslogs-stream-prefix":"ecs"}},
        stopTimeout:30
      }]
    }' > "$OUT/$svc.json"
  log "rendered $OUT/$svc.json"
done
