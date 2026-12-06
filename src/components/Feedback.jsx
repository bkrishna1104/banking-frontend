// Small shared presentational helpers for loading / error / empty states.

export function Loading({ text = 'Loading...' }) {
  return <div className="state state-loading" role="status">{text}</div>;
}

export function ErrorMessage({ error }) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message;
  return <div className="state state-error" role="alert">{message}</div>;
}

export function Empty({ text }) {
  return <div className="state state-empty">{text}</div>;
}

export function Pager({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="pager">
      <button disabled={page <= 0} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page + 1} of {totalPages}</span>
      <button disabled={page + 1 >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}
