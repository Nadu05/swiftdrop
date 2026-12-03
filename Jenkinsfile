// SwiftDrop CI/CD pipeline (declarative).
//
// Flow: GitHub push (main) -> checkout exact SHA -> change detection -> tests/validation
//       -> docker build -> ECR push (immutable SHA tags) -> ECS task-def update + rolling
//       deploy -> health verification -> automatic rollback of a failed service.
//
// Agent requirements (label 'swiftdrop-docker'): JDK 21, Maven 3.9, Node 20 + npm, Docker with
// BuildKit, AWS CLI v2, jq, git. AWS access comes from the EC2 instance profile - there are NO
// AWS keys in Jenkins. See docs/deployment/CICD.md and jenkins/agent/install-agent-tools.sh.
//
// Jenkins plugins: Pipeline, Git, GitHub, Credentials Binding, JUnit, Mailer (optional).
// Jenkins credential 'swiftdrop-dev-env' (Secret file) = contents of
// infrastructure/aws/environments/dev.env (non-secret deployment config).

pipeline {
  agent { label 'swiftdrop-docker' }

  triggers { githubPush() }

  options {
    timestamps()
    timeout(time: 90, unit: 'MINUTES')
    disableConcurrentBuilds()                      // never deploy twice to the same environment at once
    buildDiscarder(logRotator(numToKeepStr: '50', artifactNumToKeepStr: '20'))
  }

  parameters {
    booleanParam(name: 'FULL_DEPLOY', defaultValue: false, description: 'Build and deploy ALL seven services')
    booleanParam(name: 'SKIP_DEPLOY', defaultValue: false, description: 'CI only: build, test and push images, do not deploy')
    choice(name: 'DEPLOY_ENV', choices: ['dev'], description: 'Target environment')
  }

  environment {
    AWS_REGION      = 'ap-southeast-1'
    DEPLOY_ENV      = "${params.DEPLOY_ENV ?: 'dev'}"
    DOCKER_BUILDKIT = '1'
    NOTIFY_EMAIL    = ''                           // set to the team address to enable e-mail notices
  }

  stages {

    stage('Checkout') {
      steps {
        checkout scm
        script {
          env.GIT_COMMIT_FULL = sh(returnStdout: true, script: 'git rev-parse HEAD').trim()
          env.IMAGE_TAG       = sh(returnStdout: true, script: 'git rev-parse --short=7 HEAD').trim()
          env.GIT_BRANCH_NAME = (env.BRANCH_NAME ?: env.GIT_BRANCH ?: '').replaceFirst('^origin/', '')
          echo "Commit ${env.GIT_COMMIT_FULL} (tag ${env.IMAGE_TAG}) on branch '${env.GIT_BRANCH_NAME}'"
        }
        sh 'mkdir -p build && chmod +x jenkins/scripts/*.sh infrastructure/aws/scripts/*.sh'
      }
    }

    stage('Source validation') {
      steps {
        script {
          if (env.GIT_BRANCH_NAME != 'main') {
            error("Deployments run only from 'main' (got '${env.GIT_BRANCH_NAME}').")
          }
        }
        sh '''
          set -e
          jq empty infrastructure/aws/services.json
          for s in jenkins/scripts/*.sh infrastructure/aws/scripts/*.sh; do bash -n "$s"; done
          if git ls-files | grep -E '(^|/)\\.env$'; then echo "A .env file is committed!"; exit 1; fi
        '''
      }
    }

    stage('Change detection') {
      steps {
        script {
          withEnv(["FORCE_FULL=${params.FULL_DEPLOY}", "BASE_COMMIT=${env.GIT_PREVIOUS_SUCCESSFUL_COMMIT ?: ''}"]) {
            sh 'jenkins/scripts/detect-changes.sh build/changed-services.txt'
          }
          env.SERVICES = readFile('build/changed-services.txt').trim().split('\n').findAll { it }.join(',')
          echo "Services to build/deploy: ${env.SERVICES ?: '(none)'}"
          currentBuild.description = "${env.IMAGE_TAG}: ${env.SERVICES ?: 'no service changes'}"
        }
      }
    }

    stage('Backend tests') {
      when { expression { env.SERVICES } }
      steps {
        script {
          def backends = env.SERVICES.split(',').findAll { it != 'frontend' }
          def jobs = [:]
          backends.each { svc ->
            jobs[svc] = {
              dir(svcField(svc, 'path')) { sh 'mvn -B -ntp verify' }   // compile + tests; fails the build on error
            }
          }
          if (jobs) { parallel jobs }
        }
      }
      post { always { junit allowEmptyResults: true, testResults: '**/target/surefire-reports/*.xml' } }
    }

    stage('Frontend validation') {
      when { expression { env.SERVICES?.split(',')?.contains('frontend') } }
      steps {
        dir('frontend') {
          sh '''
            npm ci
            npm run lint
            npm run typecheck
            npm run build
          '''
        }
      }
    }

    stage('Build images') {
      when { expression { env.SERVICES } }
      steps {
        script {
          withDeployConfig {
            def feArgs = "NEXT_PUBLIC_API_GATEWAY_URL=${env.NEXT_PUBLIC_API_BASE_URL} " +
                         "NEXT_PUBLIC_API_BASE_URL=${env.NEXT_PUBLIC_API_BASE_URL} " +
                         "NEXT_PUBLIC_API_URL=${env.NEXT_PUBLIC_API_URL} " +
                         "NEXT_PUBLIC_GOOGLE_CLIENT_ID=${env.NEXT_PUBLIC_GOOGLE_CLIENT_ID}"
            withEnv(["FRONTEND_BUILD_ARGS=${feArgs}"]) {
              env.SERVICES.split(',').each { svc ->
                sh "jenkins/scripts/build-image.sh ${svc} ${env.IMAGE_TAG}"
              }
            }
          }
        }
      }
    }

    stage('Publish to ECR') {
      when { expression { env.SERVICES } }
      steps {
        script {
          env.ECR_REGISTRY = sh(returnStdout: true, script: 'echo "$(aws sts get-caller-identity --query Account --output text).dkr.ecr.$AWS_REGION.amazonaws.com"').trim()
          sh 'aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$ECR_REGISTRY"'
          sh 'rm -f build/images.jsonl'
          env.SERVICES.split(',').each { svc ->
            sh "jenkins/scripts/push-image.sh ${svc} ${env.IMAGE_TAG} ${env.ECR_REGISTRY}"
          }
          sh 'cat build/images.jsonl'
        }
      }
    }

    stage('Deploy to ECS') {
      when { allOf { expression { env.SERVICES }; expression { !params.SKIP_DEPLOY } } }
      steps {
        script {
          env.DEPLOYED = ''
          env.FAILED_SERVICE = ''
          withDeployConfig {
            for (svc in env.SERVICES.split(',')) {            // already in deployOrder
              def image = "${env.ECR_REGISTRY}/${svcField(svc, 'ecr')}:${env.IMAGE_TAG}"
              def rc = sh(returnStatus: true, script: "jenkins/scripts/ecs-deploy.sh ${svc} ${image}")
              if (rc != 0) {
                env.FAILED_SERVICE = svc
                error("Deployment of ${svc} failed")
              }
              env.DEPLOYED = (env.DEPLOYED ? env.DEPLOYED + ',' : '') + svc
            }
          }
        }
      }
    }

    stage('Verify deployment') {
      when { allOf { expression { env.SERVICES }; expression { !params.SKIP_DEPLOY } } }
      steps {
        script {
          withDeployConfig {
            def rc = sh(returnStatus: true, script: "jenkins/scripts/verify-health.sh ${env.SERVICES.split(',').join(' ')}")
            if (rc != 0) {
              env.FAILED_SERVICE = env.SERVICES
              error('Post-deployment health verification failed')
            }
          }
        }
      }
    }
  }

  post {
    // Declarative runs 'always' first, 'failure' next and 'cleanup' last. Rollback needs the
    // workspace, so it lives in 'failure'; summary/archive/workspace cleanup live in 'cleanup'.
    failure {
      script {
        if (env.FAILED_SERVICE && !params.SKIP_DEPLOY) {
          // Roll back the failing service (or, when verification failed, every service in this build).
          withDeployConfig {
            env.FAILED_SERVICE.split(',').findAll { it }.each { svc ->
              def rc = sh(returnStatus: true, script: "jenkins/scripts/ecs-rollback.sh ${svc}")
              echo rc == 0 ? "ROLLED BACK ${svc}" : "ROLLBACK FAILED for ${svc} - manual action required"
              if (rc == 0) { env.ROLLED_BACK = (env.ROLLED_BACK ? env.ROLLED_BACK + ',' : '') + svc }
            }
          }
        }
      }
    }
    cleanup {
      script {
        def summary = [
          commit: env.GIT_COMMIT_FULL, tag: env.IMAGE_TAG, branch: env.GIT_BRANCH_NAME,
          environment: env.DEPLOY_ENV, services: env.SERVICES, deployed: env.DEPLOYED,
          failedService: env.FAILED_SERVICE, rolledBack: env.ROLLED_BACK,
          result: currentBuild.currentResult, build: env.BUILD_URL
        ]
        writeFile file: 'build/deployment-summary.json',
                  text: groovy.json.JsonOutput.prettyPrint(groovy.json.JsonOutput.toJson(summary))
        archiveArtifacts artifacts: 'build/**', allowEmptyArchive: true
        if (env.NOTIFY_EMAIL) {
          mail to: env.NOTIFY_EMAIL,
               subject: "[SwiftDrop ${env.DEPLOY_ENV}] ${currentBuild.currentResult} - ${env.IMAGE_TAG} (${env.SERVICES ?: 'no changes'})",
               body: "Commit: ${env.GIT_COMMIT_FULL}\nServices: ${env.SERVICES}\nDeployed: ${env.DEPLOYED}\nRolled back: ${env.ROLLED_BACK ?: 'no'}\n${env.BUILD_URL}"
        }
      }
      sh 'docker image prune -f --filter "until=24h" || true'
      cleanWs(deleteDirs: true, notFailBuild: true)
    }
  }
}

// Reads one field of a service from infrastructure/aws/services.json.
def svcField(String svc, String field) {
  return sh(returnStdout: true,
            script: "jq -r --arg n '${svc}' '.services[]|select(.name==\$n)|.${field}' infrastructure/aws/services.json").trim()
}

// Loads non-secret deployment config (dev.env) from a Jenkins "Secret file" credential into env.
def withDeployConfig(Closure body) {
  withCredentials([file(credentialsId: "swiftdrop-${env.DEPLOY_ENV}-env", variable: 'DEPLOY_ENV_FILE')]) {
    def vars = readFile(env.DEPLOY_ENV_FILE).split('\n')
      .collect { it.replaceAll(/\s+#.*$/, '').trim() }
      .findAll { it && !it.startsWith('#') && it.contains('=') }
    withEnv(vars) { body() }
  }
}
