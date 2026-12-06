import { useCallback, useEffect, useState } from 'react';
import { api, BACKEND_SERVICES } from '../api.js';
import StatusBadge from './StatusBadge.jsx';

async function probe(service) {
  const started = performance.now();
  const [health, info] = await Promise.allSettled([api.backendHealth(service), api.backendInfo(service)]);
  return {
    service,
    status: health.status === 'fulfilled' ? (health.value?.status || 'UNKNOWN') : 'DOWN',
    latencyMs: Math.round(performance.now() - started),
    info: info.status === 'fulfilled' ? info.value : null,
  };
}

export default function ServiceHealth({ frontend }) {
  const [rows, setRows] = useState([]);
  const [checkedAt, setCheckedAt] = useState(null);

  const refresh = useCallback(async () => {
    setRows(await Promise.all(BACKEND_SERVICES.map(probe)));
    setCheckedAt(new Date());
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return (
    <section>
      <h1>Microservice health</h1>
      <p className="muted">
        Readiness is proxied by NGINX to each Service&apos;s <code>/actuator/health/readiness</code> over Kubernetes DNS.
        {checkedAt && <> Last checked {checkedAt.toLocaleTimeString()}.</>}
      </p>
      <button onClick={refresh}>Refresh</button>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Component</th><th>Readiness</th><th>Version</th><th>Build</th><th>Commit</th><th>Environment</th><th className="num">Latency</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>frontend</td>
              <td><StatusBadge value="UP" /></td>
              <td>{frontend.version}</td>
              <td>{frontend.buildNumber}</td>
              <td className="mono">{String(frontend.gitCommit).slice(0, 7)}</td>
              <td>{frontend.environment}</td>
              <td className="num">-</td>
            </tr>
            {rows.map((r) => (
              <tr key={r.service} data-testid={`health-${r.service}`}>
                <td>{r.service}</td>
                <td><StatusBadge value={r.status} /></td>
                <td>{r.info?.version || '-'}</td>
                <td>{r.info?.buildNumber || '-'}</td>
                <td className="mono">{r.info?.gitCommit ? String(r.info.gitCommit).slice(0, 7) : '-'}</td>
                <td>{r.info?.environment || '-'}</td>
                <td className="num">{r.latencyMs} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.some((r) => r.info?.dependencies) && (
        <div className="card">
          <h2>Service-to-service dependencies</h2>
          <ul className="kv">
            {rows.filter((r) => r.info?.dependencies).flatMap((r) =>
              Object.entries(r.info.dependencies).map(([dep, st]) => (
                <li key={`${r.service}-${dep}`}><span>{r.service} &rarr; {dep}</span><StatusBadge value={st} /></li>
              )))}
          </ul>
        </div>
      )}
    </section>
  );
}
