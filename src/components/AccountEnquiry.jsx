import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, formatDateTime, formatMoney } from '../format.js';
import StatusBadge from './StatusBadge.jsx';
import { ErrorMessage, Loading } from './Feedback.jsx';

export default function AccountEnquiry({ initialAccountId = '', onViewTransactions }) {
  const [input, setInput] = useState(initialAccountId || 'ACC000000001');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const [account, balance, recent] = await Promise.all([
        api.getAccount(id),
        api.getBalance(id),
        api.getTransactions({ accountId: id, size: 5 }),
      ]);
      setData({ account, balance, recent });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (initialAccountId) load(initialAccountId); }, [initialAccountId, load]);

  return (
    <section>
      <h1>Account enquiry</h1>
      <form className="search" onSubmit={(e) => { e.preventDefault(); load(input.trim()); }}>
        <label htmlFor="account-id" className="sr-only">Account ID</label>
        <input id="account-id" value={input} onChange={(e) => setInput(e.target.value)} placeholder="ACC000000001" />
        <button type="submit">Look up</button>
      </form>
      <ErrorMessage error={error} />
      {loading && <Loading />}
      {data && (
        <>
          <div className="grid-2">
            <div className="card">
              <h2>Account <span className="mono">{data.account.accountId}</span></h2>
              <dl className="details">
                <dt>Customer</dt><dd className="mono">{data.account.customerId}</dd>
                <dt>Type</dt><dd>{data.account.accountType}</dd>
                <dt>Status</dt><dd><StatusBadge value={data.account.status} /></dd>
                <dt>Branch</dt><dd>{data.account.branchCode}</dd>
                <dt>Opened</dt><dd>{formatDate(data.account.openedOn)}</dd>
              </dl>
            </div>
            <div className="card balance-card">
              <h2>Balance</h2>
              <div className="balance">{formatMoney(data.balance.balance, data.balance.currency)}</div>
              <div className="muted">Available: {formatMoney(data.balance.availableBalance, data.balance.currency)}</div>
              <div className="muted small">As of {formatDateTime(data.balance.asOf)}</div>
            </div>
          </div>
          <div className="card">
            <h2>Recent transactions</h2>
            <table>
              <thead><tr><th>Date</th><th>Type</th><th>Status</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {data.recent.content.map((t) => (
                  <tr key={t.transactionId}>
                    <td>{formatDateTime(t.createdAt)}</td>
                    <td>{t.type}</td>
                    <td><StatusBadge value={t.status} /></td>
                    <td className={`num ${t.direction === 'CREDIT' ? 'credit' : 'debit'}`}>
                      {t.direction === 'CREDIT' ? '+' : '-'}{formatMoney(t.amount, t.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="link" onClick={() => onViewTransactions(data.account.accountId)}>
              Full transaction history &rarr;
            </button>
          </div>
        </>
      )}
    </section>
  );
}
