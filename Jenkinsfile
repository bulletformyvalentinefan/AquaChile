pipeline {
  agent { label 'built-in' }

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
          sh 'git clean -fdx'
        }
      }
    }

    stage('Instalar dependencias') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        sh 'pnpm install --frozen-lockfile'
      }
    }

    stage('Build') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        // Los Dockerfiles compilan frontend y backend; aquí solo se prepara el
        // dist que el Dockerfile del asistente copia tal cual.
        sh 'pnpm --filter asistente build'
      }
    }

    stage('Publicar imágenes') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'zot-push',
          usernameVariable: 'ZOT_USER',
          passwordVariable: 'ZOT_PASS',
        )]) {
          sh '''
            set -eu
            mkdir -p "$HOME/.docker" /kaniko/.docker
            trap 'rm -f "$HOME/.docker/config.json" /kaniko/.docker/config.json' EXIT
            printf '{"auths":{"%s":{"username":"%s","password":"%s"},"http://%s":{"username":"%s","password":"%s"}}}\n' "$REGISTRY" "$ZOT_USER" "$ZOT_PASS" "$REGISTRY" "$ZOT_USER" "$ZOT_PASS" > "$HOME/.docker/config.json"
            chmod 600 "$HOME/.docker/config.json"
            cp "$HOME/.docker/config.json" /kaniko/.docker/config.json

            /kaniko/executor \
              --context="dir://${WORKSPACE}" \
              --dockerfile="${WORKSPACE}/backend/Dockerfile" \
              --destination="${REGISTRY}/aquachile-api:${TAG}" \
              --insecure --insecure-pull \
              --snapshot-mode=redo

            /kaniko/executor \
              --context="dir://${WORKSPACE}" \
              --dockerfile="${WORKSPACE}/frontend/Dockerfile" \
              --build-arg="VITE_GOOGLE_CALENDAR_CLIENT_ID=${VITE_GOOGLE_CALENDAR_CLIENT_ID:-}" \
              --destination="${REGISTRY}/aquachile-web:${TAG}" \
              --insecure --insecure-pull \
              --snapshot-mode=redo

            /kaniko/executor \
              --context="dir://${WORKSPACE}" \
              --dockerfile="${WORKSPACE}/asistente/Dockerfile" \
              --destination="${REGISTRY}/aquachile-asistente:${TAG}" \
              --insecure --insecure-pull \
              --snapshot-mode=redo
          '''
        }
      }
    }
  }

  post {
    success {
      echo "Imágenes publicadas en ${REGISTRY} con el tag ${TAG}."
    }
    failure {
      echo 'Build fallido. Revisa los logs antes de reintentar.'
    }
  }
}
