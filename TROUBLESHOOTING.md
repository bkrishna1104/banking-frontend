# banking-frontend - Troubleshooting

Quick reference for the most common problems with this component. The full guide, with 22 scenarios including investigation steps, root cause, prevention and interview questions, is `documentation/18-TROUBLESHOOTING-GUIDE.md`.

| Symptom | Investigate | Resolution |
|---|---|---|
| Pod not Ready, rollout times out | `kubectl -n banking-dev describe pod -l app.kubernetes.io/name=frontend` | Fix probe path / resources; see guide scenario 19 |
| CrashLoopBackOff | `kubectl -n banking-dev logs deploy/frontend --previous` | Config error or OOM; scenario 15 |
| ImagePullBackOff | `kubectl -n banking-dev get events --sort-by=.lastTimestamp | tail` | Tag/repo or node IAM; scenario 14 |
| Smoke test fails | `bash scripts/smoke-test.sh --app frontend` | Scenario 20 |
| API calls return 502/504 | `kubectl -n banking-dev get cm frontend-config -o yaml | grep UPSTREAM`; `kubectl -n banking-dev logs deploy/frontend` | Upstreams must be FQDN; backend Services must exist; scenario 17 |
| Blank page / CSP errors in browser console | Browser dev tools > Console | Rebuild image; do not add inline scripts (CSP script-src self) |
| `npm ci` fails | `node -v` (>=20); lockfile present | Use Node 22; never delete package-lock.json |
| Container fails: conf.d not writable | `kubectl -n banking-dev logs deploy/frontend` | emptyDir `/etc/nginx/conf.d` must be mounted (writableDirs) |

## Useful commands

```bash
kubectl -n banking-dev get deploy,pods,svc,endpoints -l app.kubernetes.io/name=frontend -o wide
kubectl -n banking-dev logs deploy/frontend --tail=100
helm -n banking-dev history frontend
helm -n banking-dev rollback frontend <REVISION> --wait
kubectl -n banking-dev port-forward svc/frontend 8080:8080
```
