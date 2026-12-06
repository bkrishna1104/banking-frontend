import { statusTone } from '../format.js';

export default function StatusBadge({ value }) {
  const text = value || 'UNKNOWN';
  return <span className={`badge badge-${statusTone(text)}`}>{text}</span>;
}
