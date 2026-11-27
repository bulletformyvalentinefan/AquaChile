pipeline {
  agent {
    kubernetes {
      cloud 'k3s'
      label 'kaniko'
      defaultContainer 'node'
      yaml """
apiVersion: v1
kind: Pod
spec:
  serviceAccountName: jenkins-agent
  initContainers:
    - name: known-hosts
      image: jenkins/jenkins:lts-jdk21
      command:
        - /bin/sh
        - -c
        - mkdir -p /home/jenkins/agent/.ssh && ssh-keyscan github.com >> /home/jenkins/agent/.ssh/known_hosts && chmod 700 /home/jenkins/agent/.ssh && chmod 600 /home/jenkins/agent/.ssh/known_hosts && chown -R 1000:1000 /home/jenkins/agent/.ssh
      securityContext:
        runAsUser: 0
      volumeMounts:
        - name: workspace-volume
          mountPath: /home/jenkins/agent
  containers:
    - name: node
      image: node:22-alpine
      command: ['cat']
      tty: true
      workingDir: /home/jenkins/agent/workspace
      resources:
        requests:
          cpu: "1"
          memory: 2Gi
        limits:
          cpu: "2"
          memory: 4Gi
    - name: kaniko
      image: gcr.io/kaniko-project/executor:v1.24.0-debug
      command: ['cat']
      tty: true
      workingDir: /home/jenkins/agent/workspace
      resources:
        requests:
          cpu: 500m
          memory: 1Gi
        limits:
          cpu: "2"
          memory: 2Gi
"""
    }
  }

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
    timeout(time: 30, unit: 'MINUTES')
  }

  environment {
    REGISTRY = '10.20.0.8:30500'
  }

  stages {
    stage('Preparar') {
      steps {
        script {
          env.TAG = sh(script: 'date -u +%Y%m%d%H%M%S', returnStdout: true).trim()
          env.COMMIT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
          def asunto = sh(script: 'git log -1 --pretty=%s', returnStdout: true).trim()
          env.SOLO_K8S = asunto.startsWith('chore(k8s):') ? 'true' : 'false'
          echo "Commit ${env.COMMIT} · tag ${env.TAG} · solo k8s=${env.SOLO_K8S}"
        }
      }
    }

    stage('Instalar dependencias') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        container('node') {
          sh 'corepack enable'
          sh 'pnpm install --frozen-lockfile'
        }
      }
    }

    stage('Tests') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        container('node') {
          sh 'pnpm --filter frontend test'
          sh 'pnpm --filter backend test'
          sh 'pnpm --filter asistente test'
        }
      }
    }

    stage('Build') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        container('node') {
          sh 'pnpm --filter frontend build'
          sh 'pnpm --filter backend build'
          sh 'pnpm --filter asistente build'
        }
      }
    }

    stage('Publicar imágenes') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        container('kaniko') {
          withCredentials([usernamePassword(
            credentialsId: 'zot-push',
            usernameVariable: 'ZOT_USER',
            passwordVariable: 'ZOT_PASS',
          )]) {
            sh '''
              set -eu

              /kaniko/executor \
                --context="dir://${WORKSPACE}" \
                --dockerfile="${WORKSPACE}/backend/Dockerfile" \
                --destination="${REGISTRY}/aquachile-api:${TAG}" \
                --insecure --insecure-pull \
                --registry-username="${ZOT_USER}" \
                --registry-password="${ZOT_PASS}" \
                --snapshot-mode=redo

              /kaniko/executor \
                --context="dir://${WORKSPACE}" \
                --dockerfile="${WORKSPACE}/frontend/Dockerfile" \
                --build-arg="VITE_GOOGLE_CALENDAR_CLIENT_ID=${VITE_GOOGLE_CALENDAR_CLIENT_ID:-}" \
                --destination="${REGISTRY}/aquachile-web:${TAG}" \
                --insecure --insecure-pull \
                --registry-username="${ZOT_USER}" \
                --registry-password="${ZOT_PASS}" \
                --snapshot-mode=redo

              /kaniko/executor \
                --context="dir://${WORKSPACE}" \
                --dockerfile="${WORKSPACE}/asistente/Dockerfile" \
                --destination="${REGISTRY}/aquachile-asistente:${TAG}" \
                --insecure --insecure-pull \
                --registry-username="${ZOT_USER}" \
                --registry-password="${ZOT_PASS}" \
                --snapshot-mode=redo
            '''
          }
        }
      }
    }
  }

  post {
    success {
      echo "Imágenes publicadas en ${REGISTRY} con el tag ${TAG}."
    }
    failure {
      echo 'Build fallido. Revisa los logs del pod agente antes de reintentar.'
    }
  }
}
