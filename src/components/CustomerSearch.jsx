import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, ErrorMessage, Loading, Pager } from './Feedback.jsx';

export default function CustomerSearch({ onOpenCustomer }) {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (q, p) => {
    setLoading(true);
    setError(null);
    try {
      setResult(await api.searchCustomers(q, p, 15));
    } catch (e) {
      setError(e);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(submitted, page); }, [load, submitted, page]);

  const onSubmit = (e) => {
    e.preventDefault();
    setPage(0);
    setSubmitted(query.trim());
  };

  return (
    <section>
      <h1>Customer search</h1>
      <form className="search" onSubmit={onSubmit} role="search">
        <label htmlFor="customer-query" className="sr-only">Search customers</label>
        <input
          id="customer-query"
          placeholder="Customer ID, name, e-mail or city (e.g. CUST000042, Sharma, Pune)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>

      <ErrorMessage error={error} />
      {loading && <Loading />}
      {!loading && result && result.content.length === 0 && <Empty text="No customers match your search." />}
      {!loading && result && result.content.length > 0 && (
        <>
          <p className="muted">{result.totalElements} customer(s) found</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Customer ID</th><th>Name</th><th>E-mail</th><th>City</th><th>Segment</th><th /></tr>
              </thead>
              <tbody>
                {result.content.map((c) => (
                  <tr key={c.customerId}>
                    <td className="mono">{c.customerId}</td>
                    <td>{c.fullName}</td>
                    <td>{c.email}</td>
                    <td>{c.city}, {c.country}</td>
                    <td>{c.segment}</td>
                    <td><button className="link" onClick={() => onOpenCustomer(c.customerId)}>Open profile</button></td>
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
