pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timeout(time: 30, unit: 'MINUTES')
  }

  parameters {
    booleanParam(
      name: 'SKIP_DEPLOY',
      defaultValue: false,
      description: 'Build and smoke-test only — skip deploy stage'
    )
    booleanParam(
      name: 'FORCE_RECREATE',
      defaultValue: true,
      description: 'Force-recreate the app container after the new image is built'
    )
    string(
      name: 'APP_HOST_PORT',
      defaultValue: '4173',
      description: 'Host port published for the floral transition app'
    )
  }

  environment {
    COMPOSE_FILE         = 'docker-compose.yml'
    IMAGE_NAME           = 'floral-transition'
    CONTAINER_NAME       = 'floral-transition-app'
    COMPOSE_PROJECT_NAME = 'floral-transition'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh '''
          echo "Branch: ${GIT_BRANCH:-unknown}"
          echo "Commit: ${GIT_COMMIT:-unknown}"
          git rev-parse --short HEAD || true
          echo "=== Workspace files ==="
          ls -la
          test -f Jenkinsfile
          test -f Dockerfile
          test -f docker-compose.yml
          test -f package.json
          test -f server.js
          test -f public/floral-source.mp4
          test -f public/transition-sfx.wav
        '''
      }
    }

    stage('Detect Tools') {
      steps {
        sh '''
          echo "=== Agent tools ==="
          docker --version
          docker compose version
          echo "WORKSPACE=${WORKSPACE}"
          echo "PWD=$(pwd)"
        '''
      }
    }

    stage('Docker Build') {
      steps {
        sh """
          set -e
          echo "Building Floral Transition image..."
          docker build \\
            -t ${IMAGE_NAME}:${BUILD_NUMBER} \\
            -t ${IMAGE_NAME}:latest .
          docker images | grep floral-transition | head
        """
      }
    }

    stage('Smoke Test') {
      steps {
        sh """
          set -e
          docker run --rm --entrypoint node ${IMAGE_NAME}:${BUILD_NUMBER} -e "const fs=require('fs'); fs.accessSync('/app/dist/index.html'); fs.accessSync('/app/public/floral-source.mp4'); fs.accessSync('/app/public/transition-sfx.wav'); console.log('smoke_ok')"
          docker run --rm --entrypoint ffmpeg ${IMAGE_NAME}:${BUILD_NUMBER} -version | head -n 1
        """
      }
    }

    stage('Deploy') {
      when {
        expression { return !params.SKIP_DEPLOY }
      }
      steps {
        sh """
          set -e
          export IMAGE_TAG=${BUILD_NUMBER}
          export APP_HOST_PORT=${params.APP_HOST_PORT}
          echo "Starting Floral Transition on host port \${APP_HOST_PORT}..."
          docker compose -f ${COMPOSE_FILE} down --remove-orphans || true
          docker rm -f ${CONTAINER_NAME} || true
          UP_FLAGS="-d --no-build"
          if [ "${params.FORCE_RECREATE}" = "true" ]; then
            UP_FLAGS="\$UP_FLAGS --force-recreate"
          fi
          docker compose -f ${COMPOSE_FILE} up \$UP_FLAGS app
          echo "Waiting for health via docker exec..."
          i=1
          while [ \$i -le 30 ]; do
            if docker exec ${CONTAINER_NAME} wget -qO- http://127.0.0.1:4173/health > /tmp/floral_health.json 2>/dev/null; then
              echo "App healthy"
              cat /tmp/floral_health.json
              echo
              docker compose -f ${COMPOSE_FILE} ps
              exit 0
            fi
            STATUS=\$(docker inspect -f '{{.State.Health.Status}}' ${CONTAINER_NAME} 2>/dev/null || echo unknown)
            echo "attempt \$i: health=\$STATUS"
            i=\$((i + 1))
            sleep 3
          done
          echo "App failed to become healthy"
          docker compose -f ${COMPOSE_FILE} ps || true
          docker logs ${CONTAINER_NAME} --tail=80 || true
          exit 1
        """
      }
    }

    stage('Post-Deploy Check') {
      when {
        expression { return !params.SKIP_DEPLOY }
      }
      steps {
        sh """
          set -e
          echo "=== Container status ==="
          docker compose -f ${COMPOSE_FILE} ps
          echo "=== Health ==="
          docker exec ${CONTAINER_NAME} wget -qO- http://127.0.0.1:4173/health
          echo
          echo "=== UI responds ==="
          docker exec ${CONTAINER_NAME} wget -qO- http://127.0.0.1:4173/ > /tmp/floral_ui.html
          test -s /tmp/floral_ui.html
          echo "UI HTML fetched"
        """
      }
    }
  }

  post {
    success {
      echo "Floral Transition build #${BUILD_NUMBER} succeeded"
      echo "App: http://127.0.0.1:${params.APP_HOST_PORT}"
      echo "Health: http://127.0.0.1:${params.APP_HOST_PORT}/health"
    }
    failure {
      echo "Floral Transition build #${BUILD_NUMBER} failed"
      sh """
        docker compose -f ${COMPOSE_FILE} ps || true
        docker logs ${CONTAINER_NAME} --tail=80 || true
      """
    }
  }
}
