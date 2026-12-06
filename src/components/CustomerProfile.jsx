import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatDate, formatMoney } from '../format.js';
import StatusBadge from './StatusBadge.jsx';
import { ErrorMessage, Loading } from './Feedback.jsx';

export default function CustomerProfile({ customerId, onOpenAccount, onBack }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    if (!customerId) return undefined;
    let active = true;
    setState({ loading: true });
    Promise.allSettled([api.getCustomer(customerId), api.getKyc(customerId), api.getCustomerAccounts(customerId)])
      .then(([customer, kyc, accounts]) => {
        if (!active) return;
        setState({
          loading: false,
          customer: customer.status === 'fulfilled' ? customer.value : null,
          customerError: customer.status === 'rejected' ? customer.reason : null,
          kyc: kyc.status === 'fulfilled' ? kyc.value : null,
          kycError: kyc.status === 'rejected' ? kyc.reason : null,
          accounts: accounts.status === 'fulfilled' ? accounts.value : null,
          accountsError: accounts.status === 'rejected' ? accounts.reason : null,
        });
      });
    return () => { active = false; };
  }, [customerId]);

  if (!customerId) return <p className="muted">Select a customer from the search page.</p>;
  if (state.loading) return <Loading text={`Loading ${customerId}...`} />;

  const { customer, kyc, accounts } = state;
  return (
    <section>
      <button className="link" onClick={onBack}>&larr; Back to search</button>
      <h1>Customer profile <span className="mono">{customerId}</span></h1>
      <ErrorMessage error={state.customerError} />

      <div className="grid-2">
        {customer && (
          <div className="card">
            <h2>{customer.fullName}</h2>
            <dl className="details">
              <dt>E-mail</dt><dd>{customer.email}</dd>
              <dt>Phone</dt><dd>{customer.phone || '-'}</dd>
              <dt>Date of birth</dt><dd>{formatDate(customer.dateOfBirth)}</dd>
              <dt>Location</dt><dd>{customer.city}, {customer.country}</dd>
              <dt>Segment</dt><dd>{customer.segment}</dd>
              <dt>Customer since</dt><dd>{formatDate(customer.createdAt)}</dd>
            </dl>
          </div>
        )}
        <div className="card">
          <h2>KYC status</h2>
          <ErrorMessage error={state.kycError} />
          {kyc && (
            <dl className="details">
              <dt>Status</dt><dd><StatusBadge value={kyc.status} /></dd>
              <dt>Risk rating</dt><dd><StatusBadge value={kyc.riskRating} /></dd>
              <dt>Document</dt><dd>{kyc.documentType} ({kyc.documentNumberMasked})</dd>
              <dt>Verified on</dt><dd>{formatDate(kyc.verifiedOn)}</dd>
              <dt>Expires on</dt><dd>{formatDate(kyc.expiresOn)}</dd>
              <dt>Reviewer</dt><dd>{kyc.reviewer}</dd>
            </dl>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Accounts</h2>
        <ErrorMessage error={state.accountsError} />
        {accounts && (
          <>
            <p className="muted">
              {accounts.accountCount} account(s) &middot; total ledger balance {formatMoney(accounts.totalBalance)}
            </p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Account</th><th>Type</th><th>Status</th><th className="num">Balance</th><th /></tr></thead>
                <tbody>
                  {accounts.accounts.map((a) => (
                    <tr key={a.accountId}>
                      <td className="mono">{a.accountId}</td>
                      <td>{a.accountType}</td>
                      <td><StatusBadge value={a.status} /></td>
                      <td className="num">{formatMoney(a.balance, a.currency)}</td>
                      <td><button className="link" onClick={() => onOpenAccount(a.accountId)}>Enquire</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
