import { useState } from 'react';
import { api } from '../api.js';
import { formatMoney, validateTransfer } from '../format.js';
import StatusBadge from './StatusBadge.jsx';
import { ErrorMessage } from './Feedback.jsx';

const EMPTY = { fromAccountId: '', toAccountId: '', amount: '', description: '' };

export default function TransferForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const v = validateTransfer(form);
    setErrors(v);
    setResult(null);
    setError(null);
    if (Object.keys(v).length > 0) return;
    setSubmitting(true);
    try {
      setResult(await api.transfer({
        fromAccountId: form.fromAccountId.trim(),
        toAccountId: form.toAccountId.trim(),
        amount: Number(form.amount),
        description: form.description.trim() || undefined,
      }));
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section>
      <h1>Simulated fund transfer</h1>
      <div className="callout">
        This screen demonstrates the transfer workflow only. Accounts are validated by the Account API and the
        outcome is recorded in transaction history, but <strong>no money moves and balances do not change</strong>.
        Try an amount above 2,00,000 for PENDING, or more than the available balance for FAILED.
      </div>
      <form className="form card" onSubmit={onSubmit} noValidate>
        <label>
          From account
          <input name="fromAccountId" value={form.fromAccountId} onChange={update('fromAccountId')} placeholder="ACC000000001" />
          {errors.fromAccountId && <span className="field-error">{errors.fromAccountId}</span>}
        </label>
        <label>
          To account
          <input name="toAccountId" value={form.toAccountId} onChange={update('toAccountId')} placeholder="ACC000000002" />
          {errors.toAccountId && <span className="field-error">{errors.toAccountId}</span>}
        </label>
        <label>
          Amount (INR)
          <input name="amount" inputMode="decimal" value={form.amount} onChange={update('amount')} placeholder="1500.00" />
          {errors.amount && <span className="field-error">{errors.amount}</span>}
        </label>
        <label>
          Description (optional)
          <input name="description" maxLength={140} value={form.description} onChange={update('description')} />
        </label>
        <div className="form-actions">
          <button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit simulated transfer'}</button>
          <button type="button" className="secondary" onClick={() => { setForm(EMPTY); setErrors({}); setResult(null); }}>
            Reset
          </button>
        </div>
      </form>
      <ErrorMessage error={error} />
      {result && (
        <div className="card result" data-testid="transfer-result">
          <h2>Result <StatusBadge value={result.status} /></h2>
          <dl className="details">
            <dt>Reference</dt><dd className="mono">{result.transferId}</dd>
            <dt>Reason</dt><dd>{result.reason}</dd>
            <dt>Amount</dt><dd>{formatMoney(result.amount, result.currency)}</dd>
            <dt>From &rarr; To</dt><dd className="mono">{result.fromAccountId} &rarr; {result.toAccountId}</dd>
          </dl>
          <p className="small muted">{result.notice}</p>
        </div>
      )}
    </section>
  );
}
