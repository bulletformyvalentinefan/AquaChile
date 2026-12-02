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
    WORKSPACE_SUBPATH = 'workspace/aquachile-main'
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

    stage('Publicar imágenes') {
      when {
        expression { env.SOLO_K8S != 'true' }
      }
      steps {
        sh './scripts/kaniko-job.sh api backend/Dockerfile'
        sh '''
          BUILD_ARG=""
          if [ -n "${VITE_GOOGLE_CALENDAR_CLIENT_ID:-}" ]; then
            BUILD_ARG="VITE_GOOGLE_CALENDAR_CLIENT_ID=${VITE_GOOGLE_CALENDAR_CLIENT_ID}"
          fi
          if [ -n "${VITE_TURNSTILE_SITE_KEY:-}" ]; then
            BUILD_ARG="${BUILD_ARG:+$BUILD_ARG }VITE_TURNSTILE_SITE_KEY=${VITE_TURNSTILE_SITE_KEY}"
          fi
          ./scripts/kaniko-job.sh web frontend/Dockerfile "$BUILD_ARG"
        '''
        sh './scripts/kaniko-job.sh asistente asistente/Dockerfile'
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
