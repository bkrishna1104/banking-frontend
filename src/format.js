// Display helpers. Kept pure so they are trivial to unit test.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export function formatMoney(value, currency = 'INR') {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  if (Number.isNaN(n)) return '-';
  if (currency === 'INR') return inr.format(n);
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(n);
}

export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toISOString().slice(0, 10);
}

export function formatDateTime(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** Maps a business status to a badge colour class. */
export function statusTone(status) {
  switch ((status || '').toUpperCase()) {
    case 'SUCCESS':
    case 'ACTIVE':
    case 'VERIFIED':
    case 'UP':
    case 'LOW':
      return 'good';
    case 'PENDING':
    case 'DORMANT':
    case 'MEDIUM':
    case 'UNAVAILABLE':
      return 'warn';
    case 'FAILED':
    case 'FROZEN':
    case 'CLOSED':
    case 'REJECTED':
    case 'EXPIRED':
    case 'DOWN':
    case 'HIGH':
      return 'bad';
    default:
      return 'neutral';
  }
}

/** Client-side validation for the simulated transfer form (the server validates again). */
export function validateTransfer({ fromAccountId, toAccountId, amount }) {
  const errors = {};
  const idPattern = /^ACC\d{9}$/;
  if (!idPattern.test((fromAccountId || '').trim())) errors.fromAccountId = 'Use format ACC000000001';
  if (!idPattern.test((toAccountId || '').trim())) errors.toAccountId = 'Use format ACC000000001';
  if (!errors.fromAccountId && !errors.toAccountId && fromAccountId.trim() === toAccountId.trim()) {
    errors.toAccountId = 'Destination must differ from source';
  }
  const n = Number(amount);
  if (!amount || Number.isNaN(n) || n <= 0) errors.amount = 'Enter an amount greater than zero';
  else if (n > 10000000) errors.amount = 'Maximum simulated amount is 1,00,00,000';
  else if (!/^\d+(\.\d{1,2})?$/.test(String(amount).trim())) errors.amount = 'At most two decimal places';
  return errors;
}
