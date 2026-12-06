import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDateTime, formatMoney } from '../format.js';
import StatusBadge from './StatusBadge.jsx';
import { Empty, ErrorMessage, Loading, Pager } from './Feedback.jsx';

export default function TransactionHistory({ initialAccountId = '' }) {
  const [filters, setFilters] = useState({ accountId: initialAccountId, status: '' });
  const [applied, setApplied] = useState({ accountId: initialAccountId, status: '' });
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (f, p) => {
    setLoading(true);
    setError(null);
    try {
      setResult(await api.getTransactions({ ...f, page: p, size: 20 }));
    } catch (e) {
      setError(e);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(applied, page); }, [load, applied, page]);

  return (
    <section>
      <h1>Transaction history</h1>
      <form
        className="filters"
        onSubmit={(e) => { e.preventDefault(); setPage(0); setApplied({ ...filters, accountId: filters.accountId.trim() }); }}
      >
        <label>
          Account ID
          <input value={filters.accountId} placeholder="All accounts"
                 onChange={(e) => setFilters({ ...filters, accountId: e.target.value })} />
        </label>
        <label>
          Status
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All</option>
            <option value="SUCCESS">Successful</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
          </select>
        </label>
        <button type="submit">Apply</button>
      </form>

      <ErrorMessage error={error} />
      {loading && <Loading />}
      {!loading && result && result.content.length === 0 && <Empty text="No transactions match the filters." />}
      {!loading && result && result.content.length > 0 && (
        <>
          <p className="muted">{result.totalElements} transaction(s)</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Transaction</th><th>Date</th><th>Account</th><th>Type</th><th>Channel</th>
                  <th>Status</th><th className="num">Amount</th></tr>
              </thead>
              <tbody>
                {result.content.map((t) => (
                  <tr key={t.transactionId} title={t.failureReason || t.description}>
                    <td className="mono">{t.transactionId}</td>
                    <td>{formatDateTime(t.createdAt)}</td>
                    <td className="mono">{t.accountId}</td>
                    <td>{t.type}</td>
                    <td>{t.channel}</td>
                    <td><StatusBadge value={t.status} />{t.failureReason && <div className="small muted">{t.failureReason}</div>}</td>
                    <td className={`num ${t.direction === 'CREDIT' ? 'credit' : 'debit'}`}>
                      {t.direction === 'CREDIT' ? '+' : '-'}{formatMoney(t.amount, t.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={result.page} totalPages={result.totalPages} onChange={setPage} />
        </>
      )}
    </section>
  );
}
