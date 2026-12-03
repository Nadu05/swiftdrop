#!/usr/bin/env bash
# Installs the tools the Jenkinsfile expects on an Ubuntu 22.04/24.04 Jenkins agent
# (run once as root on the EC2 agent). Label the node 'swiftdrop-docker' in Jenkins.
set -euo pipefail

apt-get update
apt-get install -y ca-certificates curl gnupg git jq unzip openjdk-21-jdk-headless maven docker.io

# Node 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# AWS CLI v2
curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscliv2.zip
unzip -q -o /tmp/awscliv2.zip -d /tmp && /tmp/aws/install --update

# Docker buildx (BuildKit cache mounts are used by the Java Dockerfiles)
apt-get install -y docker-buildx-plugin || true

usermod -aG docker jenkins || true
systemctl enable --now docker

java -version; mvn -v | head -1; node -v; aws --version; docker --version; jq --version
