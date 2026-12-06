# syntax=docker/dockerfile:1.7
# =====================================================================================
# TechVantageSolutions Banking - frontend container image
# Stage 1: build the React app with Node.js.  Stage 2: serve static files with an
# UNPRIVILEGED NGINX that also reverse-proxies /api/v1/* to the backend Services.
# Explained line by line in documentation/12-DOCKERFILE-EXPLAINED.md
# =====================================================================================
ARG NODE_IMAGE=node:22.16.0-alpine3.21
ARG RUNTIME_IMAGE=nginxinc/nginx-unprivileged:1.28.0-alpine

# ---------------------------------------------------------------- stage 1: build
FROM ${NODE_IMAGE} AS build
WORKDIR /app

# Dependency manifests first => `npm ci` layer is cached until package*.json changes.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
# Unit tests run in the workflow step "04 Unit tests"; the image build only compiles.
RUN npm run build

# ---------------------------------------------------------------- stage 2: runtime
FROM ${RUNTIME_IMAGE} AS runtime

ARG APP_VERSION=1.0.0
ARG GIT_COMMIT=unknown
ARG BUILD_NUMBER=local
ARG BUILD_DATE=unknown

LABEL org.opencontainers.image.title="banking-frontend" \
      org.opencontainers.image.description="TechVantageSolutions training - Operations Portal UI + NGINX reverse proxy" \
      org.opencontainers.image.vendor="TechVantageSolutions" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_COMMIT}" \
      org.opencontainers.image.created="${BUILD_DATE}" \
      org.opencontainers.image.licenses="Proprietary-Training"

# Defaults suit docker-compose (Docker DNS). Helm overrides the upstreams with
# fully-qualified Kubernetes Service names via the ConfigMap.
ENV CUSTOMER_API_UPSTREAM=customer-api:8081 \
    ACCOUNT_API_UPSTREAM=account-api:8082 \
    TRANSACTION_API_UPSTREAM=transaction-api:8083 \
    BANKING_ENVIRONMENT=DEV \
    APP_VERSION=${APP_VERSION} \
    GIT_COMMIT=${GIT_COMMIT} \
    BUILD_NUMBER=${BUILD_NUMBER} \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENVSUBST_FILTER="^(CUSTOMER_API_UPSTREAM|ACCOUNT_API_UPSTREAM|TRANSACTION_API_UPSTREAM|BANKING_ENVIRONMENT|APP_VERSION|GIT_COMMIT|BUILD_NUMBER|NGINX_LOCAL_RESOLVERS)$"

# The base image already runs as the unprivileged "nginx" user (UID 101); switch to root
# only for the file operations below, then drop privileges again.
USER root
RUN rm -f /etc/nginx/conf.d/default.conf
COPY --chmod=0644 nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# Fail the IMAGE BUILD (not the deployment) if the NGINX template is invalid:
# render it with sample values and run `nginx -t` against a throw-away copy.
RUN set -eu; \
    export NGINX_LOCAL_RESOLVERS=127.0.0.11 CUSTOMER_API_UPSTREAM=127.0.0.1:8081 \
           ACCOUNT_API_UPSTREAM=127.0.0.1:8082 TRANSACTION_API_UPSTREAM=127.0.0.1:8083; \
    envsubst "$(env | sed -nE 's/^((CUSTOMER|ACCOUNT|TRANSACTION)_API_UPSTREAM|BANKING_ENVIRONMENT|APP_VERSION|GIT_COMMIT|BUILD_NUMBER|NGINX_LOCAL_RESOLVERS)=.*/${\1}/p' | tr '\n' ' ')" \
      < /etc/nginx/templates/default.conf.template > /tmp/validate.conf; \
    sed 's#/etc/nginx/conf.d/\*.conf#/tmp/validate.conf#' /etc/nginx/nginx.conf > /tmp/nginx-validate.conf; \
    nginx -t -c /tmp/nginx-validate.conf; \
    rm -f /tmp/validate.conf /tmp/nginx-validate.conf; \
    chown -R 101:101 /etc/nginx/conf.d

USER 101
EXPOSE 8080
# Entrypoint/CMD are inherited from the base image (docker-entrypoint.sh renders the template, then
# starts `nginx -g 'daemon off;'` as PID 1 so SIGQUIT/SIGTERM give a graceful shutdown).
