// ==========================================================
// Your Cinema - Declarative Jenkins Pipeline
//
// Secrets configured in Jenkins as "Secret file" credentials:
//   your-cinema-backend-env  -> .env file for backend
//
// Jenkins credential IDs used (configure in
//   Manage Jenkins -> Credentials):
//   * your-cinema-backend-env   (Secret file)
// ==========================================================

pipeline {
    agent any

    environment {
        COMPOSE_PROJECT_NAME = "your-cinema"
        BACKEND_IMAGE        = "your-cinema-backend"
        FRONTEND_IMAGE       = "your-cinema-frontend"
        BACKEND_CONTAINER    = "project-your-cinema-backend"
        FRONTEND_CONTAINER   = "project-your-cinema-frontend"
        IMAGE_TAG            = "${env.BUILD_NUMBER}"
        PG_NETWORK           = "pg-net"
        PROXY_NETWORK        = "proxy-net"
        APP_NETWORK          = "your-cinema-net"
        COMPOSE_VERSION      = "v2.24.1"
        DOCKER_BUILDKIT      = "1"
    }

    options {
        buildDiscarder(logRotator(numToKeepStr: "10"))
        disableConcurrentBuilds()
        timeout(time: 20, unit: "MINUTES")
        timestamps()
        skipDefaultCheckout()
    }

    stages {

        // --------------------------------------------------
        // 1. Checkout
        // --------------------------------------------------
        stage("Checkout") {
            steps {
                checkout scm
                sh "git log -1 --format='%h %s'"
            }
        }

        // --------------------------------------------------
        // 2. Prepare env files from Jenkins Secret files
        // --------------------------------------------------
        stage("Prepare Environment Files") {
            steps {
                withCredentials([
                    file(credentialsId: "your-cinema-backend-env", variable: "BACKEND_ENV_FILE")
                ]) {
                    sh """
                        cp "\${BACKEND_ENV_FILE}" backend/.env
                        echo "Backend .env injected successfully"
                    """
                }
            }
        }

        // --------------------------------------------------
        // 3. Ensure external Docker networks & Compose CLI exist
        // --------------------------------------------------
        stage("Ensure Docker Network & Compose") {
            steps {
                script {
                    sh """
                        for net in ${PG_NETWORK} ${PROXY_NETWORK} ${APP_NETWORK}; do
                            if ! docker network inspect "\$net" >/dev/null 2>&1; then
                                echo "Network \$net not found - creating it..."
                                docker network create --driver bridge "\$net"
                            else
                                echo "Network \$net already exists"
                            fi
                        done
                    """

                    env.COMPOSE_COMMAND = sh(script: """
                        if docker-compose version >/dev/null 2>&1; then
                            echo "docker-compose"
                        elif docker compose version >/dev/null 2>&1; then
                            echo "docker compose"
                        else
                            BIN_DIR="\${HOME:-/tmp}/.local/bin"
                            COMPOSE_BIN="\${BIN_DIR}/docker-compose"
                            if [ ! -x "\${COMPOSE_BIN}" ]; then
                                echo "Docker Compose not found - downloading ${COMPOSE_VERSION} to \${COMPOSE_BIN}..." >&2
                                mkdir -p "\${BIN_DIR}" >&2
                                curl -fsSL "https://github.com/docker/compose/releases/download/${COMPOSE_VERSION}/docker-compose-linux-\$(uname -m)" -o "\${COMPOSE_BIN}" >&2
                                chmod +x "\${COMPOSE_BIN}" >&2
                            fi
                            echo "\${COMPOSE_BIN}"
                        fi
                    """, returnStdout: true).trim()
                    echo "Using Docker Compose command: ${env.COMPOSE_COMMAND}"
                }
            }
        }

        // --------------------------------------------------
        // 4. Build Docker images
        // --------------------------------------------------
        stage("Build Images") {
            parallel {
                stage("Build Backend") {
                    steps {
                        sh """
                            docker build \
                                --target production \
                                -t ${BACKEND_IMAGE}:${IMAGE_TAG} \
                                -t ${BACKEND_IMAGE}:latest \
                                ./backend
                        """
                    }
                }
                stage("Build Frontend") {
                    steps {
                        sh """
                            docker build \
                                --target production \
                                --build-arg VITE_API_URL=https://vijayott.duckdns.org \
                                -t ${FRONTEND_IMAGE}:${IMAGE_TAG} \
                                -t ${FRONTEND_IMAGE}:latest \
                                ./frontend
                        """
                    }
                }
            }
        }

        // --------------------------------------------------
        // 5. Deploy
        // --------------------------------------------------
        stage("Deploy") {
            steps {
                sh """
                    # Remove legacy container names from pre-compose runs if any exist
                    docker rm -f your-cinema-frontend your-cinema-backend 2>/dev/null || true

                    echo "Deploying with ${env.COMPOSE_COMMAND}..."
                    ${env.COMPOSE_COMMAND} -f docker-compose.yml up -d --remove-orphans --force-recreate

                    echo "Waiting for backend (${BACKEND_CONTAINER}) to become healthy..."
                    for i in \$(seq 1 15); do
                        STATUS=\$(docker inspect --format="{{.State.Health.Status}}" ${BACKEND_CONTAINER} 2>/dev/null || echo "not_found")
                        if [ "\$STATUS" = "healthy" ]; then
                            echo "Backend is healthy."
                            break
                        fi
                        echo "  Status: \$STATUS - waiting (attempt \$i/15)..."
                        sleep 2
                    done

                    echo "Waiting for frontend (${FRONTEND_CONTAINER}) to become healthy..."
                    for i in \$(seq 1 15); do
                        STATUS=\$(docker inspect --format="{{.State.Health.Status}}" ${FRONTEND_CONTAINER} 2>/dev/null || echo "not_found")
                        if [ "\$STATUS" = "healthy" ]; then
                            echo "Frontend is healthy."
                            break
                        fi
                        echo "  Status: \$STATUS - waiting (attempt \$i/15)..."
                        sleep 2
                    done
                """
            }
        }

        // --------------------------------------------------
        // 6. Smoke Test
        // --------------------------------------------------
        stage("Smoke Test") {
            steps {
                sh """
                    echo "Testing backend container health..."
                    docker exec ${BACKEND_CONTAINER} wget -qO- http://127.0.0.1:5000/api/health

                    echo "Testing frontend container..."
                    docker exec ${FRONTEND_CONTAINER} wget -qO- http://127.0.0.1:80/ >/dev/null
                    echo "Frontend container is serving traffic."

                    echo "Testing frontend reverse proxy to backend..."
                    docker exec ${FRONTEND_CONTAINER} wget -qO- http://127.0.0.1:80/api/health
                    echo "All smoke tests passed successfully."
                """
            }
        }

    }

    post {
        always {
            sh """
                rm -f backend/.env || true
                docker image prune -f >/dev/null 2>&1 || true
            """
        }
        success {
            echo "Deployment succeeded - Your Cinema is live."
        }
        failure {
            echo "Deployment FAILED - check logs above."
            sh """
                if [ -n "${env.COMPOSE_COMMAND ?: ''}" ]; then
                    ${env.COMPOSE_COMMAND ?: ''} -f docker-compose.yml logs --tail=100 || true
                else
                    echo "=== Backend Logs ==="
                    docker logs --tail=100 ${BACKEND_CONTAINER} || true
                    echo "=== Frontend Logs ==="
                    docker logs --tail=100 ${FRONTEND_CONTAINER} || true
                fi
            """
        }
    }
}
