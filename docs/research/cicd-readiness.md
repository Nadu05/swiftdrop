# SwiftDrop CI/CD Readiness Assessment

Date: 2026-12-02. Based on repository inspection only (no AWS or Jenkins checks were run).

## Verdict
**Not ready to implement the pipeline yet.** The repo is ready for the CI half (tests and builds). It is not ready for the CD half, because the services are configured for localhost.

## Ready
- Seven deployable units exist: `frontend`, `api-gateway`, and `services/{identity,organization,order,dispatch,notification}-service`.
- Each has its own `Dockerfile` and its own `pom.xml`. There is no parent or aggregator POM, so Maven builds are independent.
- All backends use Spring Boot 3.2.5 and Java 21, and all include the Actuator.
- The frontend has `package-lock.json` and `output: 'standalone'`. Its Dockerfile is already multi-stage.
- Tests use H2, with no Testcontainers. They should run on a plain agent without Docker-in-Docker, apart from `PostalAreaRepositoryPostgresTest`, which needs checking.
- The `.gitignore` excludes `.env`, `target/` and `*.jar`.
- Remote: `github.com/Nadu05/swiftdrop`, branch `main`. Existing workflows (`neon-*.yml`) only handle Neon DB migrations.

## Blockers and gaps
| # | Gap | Evidence | Impact |
|---|---|---|---|
| 1 | Config is hardcoded to localhost | Each service's `application.yml` has `jdbc:...localhost:5433`, `rabbitmq.host: localhost`, and plaintext DB and RabbitMQ passwords | Containers on ECS cannot reach RDS or RabbitMQ without env overrides. Spring relaxed binding (`SPRING_DATASOURCE_URL` and similar) can override most of these without code changes. |
| 2 | Gateway routes hardcoded to `http://localhost:808x` | `api-gateway/application.yml` | The gateway cannot route on ECS. It needs override env vars or a profile (Cloud Map DNS names). |
| 3 | Gateway CORS allows only `localhost:3000` | same file | Browser calls from the production domain will fail. |
| 4 | JWT secret is committed and labelled "change-me" | `security.jwt.secret` in 5 services | This must move to Secrets Manager and be rotated. The same value must be shared by all services. |
| 5 | Service-to-service URLs are hardcoded | `base-url: http://localhost:808x` in order, dispatch and organization (only some use `${...}`) | These need env overrides. |
| 6 | Java Dockerfiles are not multi-stage | They `COPY target/*.jar`, which requires a prior Maven build on the agent | They work for CI if Jenkins builds first. Because the stage order is "test, then build image", this is acceptable. Optionally make them self-contained. They also run as root and have no `HEALTHCHECK`. |
| 7 | Frontend `NEXT_PUBLIC_*` values are baked in at build time | Dockerfile `ARG`s default to `localhost:8080` | The image is environment-specific. It needs `--build-arg` per environment, or the frontend must call same-origin `/api` through the ALB. |
| 8 | No Jenkinsfile, no `mvnw`, no `.dockerignore` for the backends, and no frontend `typecheck` script | repo listing, `package.json` | These need to be created. `next build` already runs type-checking, but a separate `tsc --noEmit` step is required by the spec. |
| 9 | Actuator exposes only `health,info` | `include: health,info` | This is fine for health checks. Check whether the health endpoint is open (unauthenticated) in the identity service's Spring Security config. |
| 10 | Dispatch and Notification have no public route, and RabbitMQ and Postgres have no AWS plan | n/a | Decide on RDS (one instance with 5 databases, or 5 instances) and on RabbitMQ (Amazon MQ vs self-run on ECS or EC2 with EFS/EBS). |
| 11 | Uncommitted `.env` files exist (`infrastructure/*/.env`, `services/identity-service/.env`) | filesystem | They are untracked and ignored, but verify they hold no real secrets. |
| 12 | DB migrations use Flyway, and the Postgres-only migration is in `db/postgresql/` | organization-service | ECS rolling deploys with schema changes need backward-compatible migrations. Rollback of the app does not roll back the schema. |

## Recommended order
1. Externalize config through env overrides (no code rewrite, mostly an ECS task definition env/secrets mapping) and add a `prod` profile for the gateway routes and CORS.
2. Create the CI portion of the Jenkinsfile: checkout, change detection, Maven and npm validation, image build and tagging.
3. Add ECR, then ECS and the ALB (Terraform or CloudFormation recommended, kept in `infrastructure/aws/`).
4. Add the CD stages: task definition update, service update, health verification and rollback.

## Open decisions (to settle with the user)
Jenkins hosting, IaC tool, RabbitMQ and Postgres hosting, domain and ACM certificate, single or multiple environments, and the change detection approach.
