import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CustomerProfile from '../components/CustomerProfile.jsx';
import AccountEnquiry from '../components/AccountEnquiry.jsx';
import TransactionHistory from '../components/TransactionHistory.jsx';
import App from '../App.jsx';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const account = {
  accountId: 'ACC000000001', customerId: 'CUST000001', accountType: 'SAVINGS', currency: 'INR',
  balance: 15000.5, availableBalance: 14000, status: 'ACTIVE', branchCode: 'TVB0001', openedOn: '2020-01-01',
};
const txnPage = {
  content: [{
    transactionId: 'TXN0000000001', accountId: 'ACC000000001', direction: 'CREDIT', type: 'SALARY_CREDIT',
    amount: 50000, currency: 'INR', status: 'SUCCESS', channel: 'ONLINE', createdAt: '2024-10-01T10:00:00Z',
  }, {
    transactionId: 'TXN0000002501', accountId: 'ACC000000001', direction: 'DEBIT', type: 'CARD_PAYMENT',
    amount: 900, currency: 'INR', status: 'FAILED', failureReason: 'Daily limit exceeded', channel: 'MOBILE',
    createdAt: '2024-09-01T10:00:00Z',
  }],
  page: 0, size: 20, totalElements: 2, totalPages: 1,
};

describe('CustomerProfile', () => {
  it('combines customer, KYC and accounts from two microservices', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.endsWith('/kyc')) {
        return json({ status: 'VERIFIED', riskRating: 'LOW', documentType: 'PASSPORT', documentNumberMasked: 'XXXX1234' });
      }
      if (u.startsWith('/api/v1/customers/')) {
        return json({ customerId: 'CUST000001', fullName: 'Aarav Sharma', email: 'a@example.com', city: 'Mumbai', country: 'India' });
      }
      if (u.startsWith('/api/v1/accounts/by-customer/')) {
        return json({ accountCount: 1, totalBalance: 15000.5, accounts: [account] });
      }
      return json({}, 404);
    });
    const onOpenAccount = vi.fn();
    render(<CustomerProfile customerId="CUST000001" onOpenAccount={onOpenAccount} onBack={() => {}} />);

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getByText('VERIFIED')).toBeInTheDocument();
    expect(screen.getByText('1 account(s)', { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enquire' }));
    expect(onOpenAccount).toHaveBeenCalledWith('ACC000000001');
  });

  it('still renders the profile when the Account API is down', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.startsWith('/api/v1/accounts')) return json({ title: 'Dependency unavailable', detail: 'Account API down' }, 503);
      if (u.endsWith('/kyc')) return json({ status: 'PENDING', riskRating: 'MEDIUM' });
      return json({ customerId: 'CUST000002', fullName: 'Priya Iyer' });
    });
    render(<CustomerProfile customerId="CUST000002" onOpenAccount={() => {}} onBack={() => {}} />);
    expect(await screen.findByText('Priya Iyer')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Account API down');
  });
});

describe('AccountEnquiry', () => {
  it('shows account, balance and recent transactions', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.endsWith('/balance')) return json({ balance: 15000.5, availableBalance: 14000, currency: 'INR', asOf: '2025-01-01T00:00:00Z' });
      if (u.startsWith('/api/v1/accounts/')) return json(account);
      if (u.startsWith('/api/v1/transactions')) return json(txnPage);
      return json({}, 404);
    });
    const onView = vi.fn();
    render(<AccountEnquiry initialAccountId="ACC000000001" onViewTransactions={onView} />);
    expect(await screen.findByText('₹15,000.50')).toBeInTheDocument();
    expect(screen.getByText('SALARY_CREDIT')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /full transaction history/i }));
    expect(onView).toHaveBeenCalledWith('ACC000000001');
  });

  it('reports an unknown account', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ title: 'Resource not found', detail: 'Account ACC999 not found' }, 404));
    render(<AccountEnquiry initialAccountId="" onViewTransactions={() => {}} />);
    const input = screen.getByLabelText('Account ID');
    await userEvent.clear(input);
    await userEvent.type(input, 'ACC999');
    await userEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Account ACC999 not found');
  });
});

describe('TransactionHistory', () => {
  it('filters by status and shows failure reasons', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json(txnPage));
    render(<TransactionHistory initialAccountId="ACC000000001" />);
    expect(await screen.findByText('Daily limit exceeded')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox'), 'FAILED');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(spy).toHaveBeenLastCalledWith(
      expect.stringContaining('accountId=ACC000000001&status=FAILED'), expect.anything()));
  });
});

describe('App navigation', () => {
  it('navigates between screens from the sidebar', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url);
      if (u.startsWith('/api/v1/transactions')) return json(txnPage);
      return json({});
    });
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Transaction history' }));
    expect(await screen.findByRole('heading', { name: 'Transaction history' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Simulated transfer' }));
    expect(screen.getByRole('heading', { name: 'Simulated fund transfer' })).toBeInTheDocument();
  });
});
