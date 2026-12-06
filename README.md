# banking-frontend

**TechVantageSolutions - Internal Banking Operations Portal - Banking Frontend** (training project, synthetic data only)

Employee-facing Operations Portal (React) served by unprivileged NGINX, which reverse-proxies /api/v1/* to the backend Services.

| Item | Value |
|---|---|
| Port | 8080 |
| Kubernetes Service (DNS) | `frontend` in namespace `banking-dev` |
| Depends on | customer-api, account-api, transaction-api |
| Image repository | `<account>.dkr.ecr.<region>.amazonaws.com/banking/frontend` |
| Helm chart | `helm/frontend` |
| Pipeline | `.github/workflows/ci-cd.yml` (GitHub Actions, 22 steps, Node.js variant) and `rollback.yml` (manual Helm rollback) |

## Endpoints

| Endpoint |
|---|
| `/ (SPA)` |
| `/healthz` |
| `/runtime-config.json` |
| `/api/v1/* (proxied)` |
| `/backend-health/<svc>, /backend-info/<svc>` |

Security headers (CSP, X-Frame-Options, nosniff) are set by NGINX; actuator/swagger paths are blocked.

## Repository layout

```text
src/                  React app (App.jsx, components/, api.js, format.js), tests in src/__tests__/
nginx/                NGINX reverse-proxy template (rendered at container start)
package.json           pinned dependency versions; package-lock.json for npm ci
Dockerfile             multi-stage, non-root runtime
helm/frontend/            Helm chart (values.yaml + values-dev.yaml)
scripts/smoke-test.sh  post-deployment smoke test (port-forward or --base-url)
.github/workflows/     ci-cd.yml (build, gates, OIDC deploy) + rollback.yml
```

## Local execution

```bash
# Prerequisites: Node.js 22 (>=20), npm 10
npm ci
npm run lint && npm run test:ci && npm run build
npm run dev          # http://localhost:5173 - proxies /api/v1/* to backends on localhost:8081-8083
```

## Docker execution

```bash
DOCKER_BUILDKIT=1 docker build -t frontend:local --build-arg APP_VERSION=1.0.0 --build-arg GIT_COMMIT=$(git rev-parse HEAD) .
# Full stack (from the project root): docker compose up --build  -> http://localhost:8080
```

## Kubernetes deployment (manual; normally done by the GitHub Actions workflow)

```bash
export AWS_REGION=ap-south-1
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
TAG=1.0.0-0-$(git rev-parse --short=7 HEAD)
helm upgrade --install frontend helm/frontend -n banking-dev \
  -f helm/frontend/values.yaml -f helm/frontend/values-dev.yaml \
  --set image.repository=$ACCOUNT.dkr.ecr.$AWS_REGION.amazonaws.com/banking/frontend --set-string image.tag=$TAG \
  --wait --timeout 6m
kubectl -n banking-dev rollout status deploy/frontend
bash scripts/smoke-test.sh --app frontend --namespace banking-dev
```

## Notes

- All data is **synthetic**.
- Troubleshooting: [TROUBLESHOOTING.md](TROUBLESHOOTING.md). Full project documentation lives in the TECHVANTAGESOLUTIONS-BANKING-DEVSECOPS package (`documentation/`).
