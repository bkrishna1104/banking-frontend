import { useEffect, useState } from 'react';
import { api, BACKEND_SERVICES } from '../api.js';
import StatusBadge from './StatusBadge.jsx';

const number = new Intl.NumberFormat('en-IN');

export default function Dashboard({ onNavigate }) {
  const [info, setInfo] = useState({});

  useEffect(() => {
    let active = true;
    Promise.allSettled(BACKEND_SERVICES.map((s) => api.backendInfo(s))).then((results) => {
      if (!active) return;
      const next = {};
      results.forEach((r, i) => { next[BACKEND_SERVICES[i]] = r.status === 'fulfilled' ? r.value : null; });
      setInfo(next);
    });
    return () => { active = false; };
  }, []);

  const ds = (svc, key) => {
    const value = info[svc]?.dataset?.[key];
    return value === undefined || value === null ? '-' : number.format(value);
  };

  const tiles = [
    { label: 'Customers', value: ds('customer-api', 'customers'), target: 'customers' },
    { label: 'KYC records', value: ds('customer-api', 'kycRecords'), target: 'customers' },
    { label: 'Accounts', value: ds('account-api', 'accounts'), target: 'accounts' },
    { label: 'Transactions', value: ds('transaction-api', 'transactions'), target: 'transactions' },
  ];

  return (
    <section>
      <h1>Operations dashboard</h1>
      <p className="muted">Customer enquiries, KYC checks, account look-ups and transaction monitoring.</p>

      <div className="tiles">
        {tiles.map((t) => (
          <button key={t.label} className="tile" onClick={() => onNavigate(t.target)}>
            <span className="tile-value">{t.value}</span>
            <span className="tile-label">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Transaction monitoring</h2>
          <ul className="kv">
            <li><StatusBadge value="SUCCESS" /> <span>{ds('transaction-api', 'success')}</span></li>
            <li><StatusBadge value="PENDING" /> <span>{ds('transaction-api', 'pending')}</span></li>
            <li><StatusBadge value="FAILED" /> <span>{ds('transaction-api', 'failed')}</span></li>
          </ul>
          <button className="link" onClick={() => onNavigate('transactions')}>Review transactions &rarr;</button>
        </div>
        <div className="card">
          <h2>Microservices</h2>
          <ul className="kv">
            {BACKEND_SERVICES.map((s) => (
              <li key={s}>
                <span>{s}</span>
                <StatusBadge value={info[s] === undefined ? 'CHECKING' : info[s] ? 'UP' : 'DOWN'} />
              </li>
            ))}
          </ul>
          <button className="link" onClick={() => onNavigate('health')}>Service health details &rarr;</button>
        </div>
      </div>
    </section>
  );
}
