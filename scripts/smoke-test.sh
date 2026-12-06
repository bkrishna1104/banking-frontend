#!/usr/bin/env bash
# =====================================================================================
# TechVantageSolutions Banking - post-deployment smoke test (shared by all four repos)
#
# Verifies that a deployed component answers its health endpoint AND real functional
# endpoints with the expected synthetic data.
#
# Two modes:
#   1. --base-url http://localhost:8081   -> test an already reachable URL (local / docker)
#   2. no --base-url                      -> open a temporary `kubectl port-forward` to the
#                                            ClusterIP Service (no public exposure needed)
#
# Usage:
#   scripts/smoke-test.sh --app customer-api [--namespace banking-dev] [--base-url URL]
#   APP=frontend scripts/smoke-test.sh
# Exit code 0 = all checks passed, 1 = at least one check failed, 2 = usage/setup error.
# =====================================================================================
set -Eeuo pipefail

APP="${APP:-customer-api}"
NAMESPACE="${NAMESPACE:-banking-dev}"
BASE_URL="${BASE_URL:-}"
RETRIES="${SMOKE_RETRIES:-10}"
SLEEP_SECONDS="${SMOKE_SLEEP_SECONDS:-3}"
KUBECONFIG_ARG=()

usage() {
  sed -n '2,20p' "$0"
  exit 2
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --app)        APP="$2"; shift 2 ;;
    --namespace)  NAMESPACE="$2"; shift 2 ;;
    --base-url)   BASE_URL="$2"; shift 2 ;;
    --kubeconfig) KUBECONFIG_ARG=(--kubeconfig "$2"); shift 2 ;;
    -h|--help)    usage ;;
    *) echo "Unknown argument: $1" >&2; usage ;;
  esac
done

case "${APP}" in
  customer-api)    SERVICE_PORT=8081; LOCAL_PORT=18081 ;;
  account-api)     SERVICE_PORT=8082; LOCAL_PORT=18082 ;;
  transaction-api) SERVICE_PORT=8083; LOCAL_PORT=18083 ;;
  frontend)        SERVICE_PORT=8080; LOCAL_PORT=18080 ;;
  *) echo "Unsupported --app '${APP}'" >&2; exit 2 ;;
esac

PF_PID=""
cleanup() {
  if [[ -n "${PF_PID}" ]] && kill -0 "${PF_PID}" 2>/dev/null; then
    kill "${PF_PID}" 2>/dev/null || true
    wait "${PF_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

log()  { printf '[smoke][%s] %s\n' "${APP}" "$*"; }
fail() { printf '[smoke][%s] FAIL: %s\n' "${APP}" "$*" >&2; FAILURES=$((FAILURES + 1)); }

command -v curl >/dev/null || { echo "curl is required" >&2; exit 2; }

if [[ -z "${BASE_URL}" ]]; then
  command -v kubectl >/dev/null || { echo "kubectl is required for port-forward mode" >&2; exit 2; }
  log "Opening port-forward svc/${APP} ${LOCAL_PORT}:${SERVICE_PORT} in namespace ${NAMESPACE}"
  kubectl "${KUBECONFIG_ARG[@]}" -n "${NAMESPACE}" port-forward "svc/${APP}" \
    "${LOCAL_PORT}:${SERVICE_PORT}" >/tmp/smoke-pf-"${APP}".log 2>&1 &
  PF_PID=$!
  BASE_URL="http://127.0.0.1:${LOCAL_PORT}"
fi

# GET a path (with retries) and require that the body contains an expected string.
check() {
  local path="$1" expected="$2" attempt=1 body=""
  while (( attempt <= RETRIES )); do
    if body="$(curl -fsS --max-time 10 "${BASE_URL}${path}" 2>/dev/null)"; then
      if [[ "${body}" == *"${expected}"* ]]; then
        log "PASS ${path} (contains '${expected}')"
        return 0
      fi
    fi
    sleep "${SLEEP_SECONDS}"
    attempt=$((attempt + 1))
  done
  fail "${path} did not return '${expected}' after ${RETRIES} attempts. Last body: ${body:0:300}"
  return 0
}

FAILURES=0
log "Target: ${BASE_URL}"

case "${APP}" in
  customer-api)
    check "/actuator/health/readiness"           '"UP"'
    check "/actuator/health/liveness"            '"UP"'
    check "/api/v1/customers/CUST000001"         '"customerId":"CUST000001"'
    check "/api/v1/customers/CUST000001/kyc"     '"status"'
    check "/api/v1/customers?q=CUST00000&size=5" '"totalElements"'
    check "/api/v1/info"                         '"service":"customer-api"'
    ;;
  account-api)
    check "/actuator/health/readiness"                  '"UP"'
    check "/api/v1/accounts/ACC000000001"               '"accountId":"ACC000000001"'
    check "/api/v1/accounts/ACC000000001/balance"       '"availableBalance"'
    check "/api/v1/accounts?customerId=CUST000001"      '"customerId":"CUST000001"'
    # Exercises Kubernetes DNS: account-api -> customer-api
    check "/api/v1/accounts/by-customer/CUST000001"     '"customerLookup":"OK"'
    check "/api/v1/info"                                '"service":"account-api"'
    ;;
  transaction-api)
    check "/actuator/health/readiness"                         '"UP"'
    check "/api/v1/transactions?accountId=ACC000000001&size=2" '"accountId":"ACC000000001"'
    check "/api/v1/transactions/TXN0000000001/status"          '"status"'
    # Exercises Kubernetes DNS: transaction-api -> account-api
    check "/api/v1/info"                                       '"account-api":"UP"'
    ;;
  frontend)
    check "/healthz"                          'ok'
    check "/"                                 'id="root"'
    # Exercises NGINX reverse proxy -> backend Kubernetes Services
    check "/api/v1/customers/CUST000001"      '"customerId":"CUST000001"'
    check "/api/v1/accounts/ACC000000001"     '"accountId":"ACC000000001"'
    check "/api/v1/transactions?size=1"       '"content"'
    ;;
esac

if (( FAILURES > 0 )); then
  log "${FAILURES} check(s) FAILED"
  exit 1
fi
log "All smoke checks passed"
