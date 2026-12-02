# SwiftDrop – CI/CD & AWS Deployment Guide

> **Status:** repository is *prepared* for deployment. No AWS resources have been created and the
> Jenkins pipeline has **not** been executed. Items marked ☐ must be done by a human with AWS/Jenkins access.

## 1. Configuration contract (one set of variable names everywhere)

Database = **Neon PostgreSQL**, one Neon project with 5 databases. Local Docker, ECS and plain
`mvn spring-boot:run` all read the same names (see `infrastructure/dev/.env.example`):

| Variable | Meaning |
|---|---|
| `NEON_HOST` / `NEON_DIRECT_HOST` | pooled host (apps) / direct host (Flyway migrations) |
| `NEON_PORT`, `NEON_SSL_MODE` | `5432`, `?sslmode=require` |
| `NEON_USER`, `NEON_PASSWORD` | default role; per-service `<SVC>_DB_USER/_DB_PASSWORD` override them |
| `<SVC>_DB_NAME` | `swiftdrop_identity`, `_organization`, `_order`, `_dispatch`, `_notification` |
| `RABBITMQ_HOST/PORT/USER/PASSWORD` | broker |
| `JWT_SECRET` | **same value in all five backend services** |
| `*_SERVICE_URL` | service-to-service and gateway routes |
| `CORS_ALLOWED_ORIGINS`, `COOKIE_SECURE`, `GOOGLE_CLIENT_ID` | identity / gateway |

`application.yml` in each service/gateway now uses `${VAR:default}`; defaults keep the old localhost
behaviour so tests and legacy local setups are unchanged. Spring's standard overrides
(`SPRING_DATASOURCE_URL`, …) still win if set.

## 2. Local development (Neon)

```powershell
cd infrastructure/dev
copy .env.example .env      # fill in Neon + secrets (the existing .env already has them)
docker compose --env-file .env up -d --build
```
Starts RabbitMQ, Mailpit, 5 services, gateway and frontend; the databases are on Neon (no local Postgres).
Docker was **not** available on the authoring machine, so this compose file is not yet run-tested.

## 3. Pipeline overview

`Jenkinsfile` stages: Checkout → Source validation (main only) → Change detection → Backend tests (parallel)
→ Frontend validation (lint, typecheck, build) → Build images → Publish to ECR → Deploy to ECS →
Verify deployment → (on failure) rollback → summary/notify/cleanup.

* **Triggers:** GitHub webhook (`githubPush()`); parameters `FULL_DEPLOY`, `SKIP_DEPLOY`.
* **Image tag:** 7-char Git SHA; ECR repos are *immutable*, scan-on-push, no `latest`.
* **Change detection** (`jenkins/scripts/detect-changes.sh`): service dir → that service; `Jenkinsfile`, `jenkins/`,
  `infrastructure/aws/` or unknown paths or missing base commit → all 7; docs/local-dev → none.
  The repo has no shared library module, so the global-file rule is the dependency rule.
* **Deploy:** copies the live task definition, swaps only the image, registers a revision, updates the service,
  waits for `services-stable`, then checks PRIMARY deployment == new revision and `COMPLETED`.
* **Rollback:** circuit breaker (enabled at service creation) + `ecs-rollback.sh` re-pins the previous revision.
* **Concurrency:** `disableConcurrentBuilds()`.

## 4. One-time setup checklist

1. ☐ **Jenkins on EC2** (controller + agent labelled `swiftdrop-docker`); run `jenkins/agent/install-agent-tools.sh`; keep Jenkins behind a security group/VPN; use HTTPS.
2. ☐ Attach an **instance profile** using `infrastructure/aws/iam/jenkins-agent-policy.json` (replace `<ACCOUNT_ID>`). No AWS keys in Jenkins.
3. ☐ Jenkins: multibranch/pipeline job on the GitHub repo, webhook `https://<jenkins>/github-webhook/`, Secret-file credential `swiftdrop-dev-env` = filled `infrastructure/aws/environments/dev.env`.
4. ☐ `infrastructure/aws/scripts/create-ecr-repos.sh` (7 repositories).
5. ☐ VPC (private subnets + **NAT** so tasks can reach Neon, or public subnets with public IP), security groups
   (ALB→frontend/gateway; services↔services; no inbound from internet to services), ECS cluster `swiftdrop-dev`,
   Cloud Map private namespace `swiftdrop.local`, ALB + ACM certificate (HTTPS), target groups:
   `/*` → frontend, `/api/*` and `/health` → api-gateway.
6. ☐ Secrets Manager secret `swiftdrop/dev/app` (JSON) with keys: `NEON_USER, NEON_PASSWORD, RABBITMQ_PASSWORD, JWT_SECRET,
   SPRING_MAIL_USERNAME, SPRING_MAIL_PASSWORD, SWIFTDROP_AI_API_KEY`. **Rotate the Neon password and generate a new
   `JWT_SECRET`** – the old values exist in plain text on a dev machine and a "change-me" default is in git history.
7. ☐ IAM roles: `swiftdrop-dev-ecs-execution` (AmazonECSTaskExecutionRolePolicy + `secretsmanager:GetSecretValue` on that secret + logs), `swiftdrop-dev-ecs-task`.
8. ☐ Push first images (`SKIP_DEPLOY=true`, `FULL_DEPLOY=true`), then `IMAGE_TAG=<sha> infrastructure/aws/scripts/bootstrap-ecs-services.sh infrastructure/aws/environments/dev.env`.
9. ☐ CloudWatch alarms (CPU/memory, `RunningTaskCount < desired`, ALB 5xx, deployment failure via EventBridge → SNS). Log groups `/ecs/swiftdrop-dev/<service>` are created by the bootstrap script (30-day retention).

## 5. Known decisions / risks still open

| Item | Note |
|---|---|
| **RabbitMQ on AWS** | Decided: self-hosted on ECS Fargate with encrypted EFS (`infrastructure/aws/scripts/bootstrap-rabbitmq.sh`, run before the app bootstrap). Single instance: a restart means a short messaging outage, no HA. Node name is pinned to `rabbit@localhost` so data survives new task IPs. EFS is slower than EBS; fine for dev, reconsider (Amazon MQ) for production. |
| **Neon scale-to-zero / cold starts** | first query after idle can be slow; consider disabling auto-suspend for the main branch. Neon is outside the AWS VPC: traffic goes over the internet (TLS). Choose the Neon region closest to `ap-southeast-1` (current dev project is `us-east-2` → high latency). |
| **Flyway on Neon** | migrations use `NEON_DIRECT_HOST` (not the pooler). Rolling back the app does not roll back schema: keep migrations backward compatible. |
| **Dispatch POD evidence** | stored on local disk (`POD_STORAGE_DIR`) – ephemeral on Fargate. Needs EFS or S3 before production. |
| **Actuator exposure** | `show-details: always` and the gateway `gateway` endpoint are public through any route to them; restrict before production. |
| **Frontend API URL** | `NEXT_PUBLIC_*` are build-time → one image per environment. With the ALB, use the public same-origin URL. |
| **Tests** | Pipeline runs `mvn verify`; `PostalAreaRepositoryPostgresTest` behaviour with no Docker/Postgres was not verified. |
| **Terraform/CDK** | infrastructure is scripted with AWS CLI + a bootstrap, not full IaC; convert once the design settles. |
