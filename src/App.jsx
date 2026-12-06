import { useEffect, useState } from 'react';
import { api } from './api.js';
import Dashboard from './components/Dashboard.jsx';
import CustomerSearch from './components/CustomerSearch.jsx';
import CustomerProfile from './components/CustomerProfile.jsx';
import AccountEnquiry from './components/AccountEnquiry.jsx';
import TransactionHistory from './components/TransactionHistory.jsx';
import TransferForm from './components/TransferForm.jsx';
import ServiceHealth from './components/ServiceHealth.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'customers', label: 'Customer search' },
  { id: 'accounts', label: 'Account enquiry' },
  { id: 'transactions', label: 'Transaction history' },
  { id: 'transfer', label: 'Simulated transfer' },
  { id: 'health', label: 'Service health' },
];

// Fallback when /runtime-config.json is unavailable (e.g. `npm run dev`).
const BUILD_DEFAULTS = {
  environment: import.meta.env.VITE_APP_ENV || 'DEV',
  version: import.meta.env.VITE_APP_VERSION || 'dev',
  gitCommit: import.meta.env.VITE_GIT_COMMIT || 'local',
  buildNumber: import.meta.env.VITE_BUILD_NUMBER || 'local',
};

export default function App() {
  const [view, setView] = useState('dashboard');
  const [customerId, setCustomerId] = useState(null);
  const [accountId, setAccountId] = useState('');
  const [runtime, setRuntime] = useState(BUILD_DEFAULTS);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api.runtimeConfig()
      .then((cfg) => { if (active && cfg) setRuntime({ ...BUILD_DEFAULTS, ...cfg }); })
      .catch(() => { /* keep build defaults */ });
    return () => { active = false; };
  }, []);

  const navigate = (target) => {
    setView(target);
    setMenuOpen(false);
  };
  const openCustomer = (id) => { setCustomerId(id); navigate('customer'); };
  const openAccount = (id) => { setAccountId(id); navigate('accounts'); };
  const openTransactions = (id) => { setAccountId(id); navigate('transactions'); };

  let content;
  switch (view) {
    case 'customers':
      content = <CustomerSearch onOpenCustomer={openCustomer} />;
      break;
    case 'customer':
      content = (
        <CustomerProfile customerId={customerId} onOpenAccount={openAccount} onBack={() => navigate('customers')} />
      );
      break;
    case 'accounts':
      content = <AccountEnquiry key={accountId} initialAccountId={accountId} onViewTransactions={openTransactions} />;
      break;
    case 'transactions':
      content = <TransactionHistory key={accountId} initialAccountId={accountId} />;
      break;
    case 'transfer':
      content = <TransferForm />;
      break;
    case 'health':
      content = <ServiceHealth frontend={runtime} />;
      break;
    default:
      content = <Dashboard onNavigate={navigate} />;
  }

  const envLabel = (runtime.environment || 'DEV').toUpperCase();

  return (
    <div className="app">
      <header className="topbar">
        <button className="menu-toggle" aria-label="Toggle navigation" onClick={() => setMenuOpen((o) => !o)}>
          &#9776;
        </button>
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">VG</span>
          <div>
            <div className="brand-name">Vantage Global Bank</div>
            <div className="brand-sub">Internal Operations Portal</div>
          </div>
        </div>
        <div className="topbar-right">
          <span className={`env-badge env-${envLabel.toLowerCase()}`} data-testid="env-badge">{envLabel}</span>
          <span className="version" data-testid="app-version">
            v{runtime.version} &middot; build {runtime.buildNumber} &middot; {String(runtime.gitCommit).slice(0, 7)}
          </span>
        </div>
      </header>

      <div className="training-banner" role="note">
        Training environment &mdash; all customers, accounts and transactions are synthetic. Transfers are simulated.
      </div>

      <div className="layout">
        <nav className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id || (view === 'customer' && item.id === 'customers') ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              {item.label}
            </button>
          ))}
          <div className="sidebar-footer">TechVantageSolutions DevSecOps Workshop</div>
        </nav>
        <main className="content">{content}</main>
      </div>
    </div>
  );
}
