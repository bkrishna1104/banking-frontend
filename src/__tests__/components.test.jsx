import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import CustomerSearch from '../components/CustomerSearch.jsx';
import TransferForm from '../components/TransferForm.jsx';
import ServiceHealth from '../components/ServiceHealth.jsx';

/** Installs a fetch mock that answers by URL prefix. */
function mockFetch(routes) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const match = Object.keys(routes).find((prefix) => String(url).startsWith(prefix));
    if (!match) return new Response('not found', { status: 404 });
    const value = routes[match];
    const { status = 200, body } = typeof value === 'function' ? value(url) : { body: value };
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
}

/** Route value that needs a non-200 status. */
const respond = (status, body) => () => ({ status, body });

const customerPage = {
  content: [{
    customerId: 'CUST000001', fullName: 'Aarav Sharma', email: 'aarav.sharma.1@example.com',
    city: 'Mumbai', country: 'India', segment: 'RETAIL',
  }],
  page: 0, size: 15, totalElements: 1, totalPages: 1,
};

describe('App shell', () => {
  it('shows the DEV environment indicator and version from runtime config', async () => {
    mockFetch({
      '/runtime-config.json': { environment: 'DEV', version: '1.0.0', gitCommit: 'abc1234def', buildNumber: '42' },
      '/backend-info/': { dataset: { customers: 1000 } },
    });
    render(<App />);
    expect(screen.getByTestId('env-badge')).toHaveTextContent('DEV');
    await waitFor(() => expect(screen.getByTestId('app-version')).toHaveTextContent('v1.0.0'));
    expect(screen.getByTestId('app-version')).toHaveTextContent('build 42');
    expect(screen.getByText(/all customers, accounts and transactions are synthetic/i)).toBeInTheDocument();
  });
});

describe('CustomerSearch', () => {
  it('lists customers and opens a profile', async () => {
    const fetchSpy = mockFetch({ '/api/v1/customers': customerPage });
    const onOpen = vi.fn();
    render(<CustomerSearch onOpenCustomer={onOpen} />);

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Search customers'), 'Sharma');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/customers?q=Sharma'), expect.anything()));

    await userEvent.click(await screen.findByRole('button', { name: 'Open profile' }));
    expect(onOpen).toHaveBeenCalledWith('CUST000001');
  });

  it('shows an error when the backend is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    render(<CustomerSearch onOpenCustomer={() => {}} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/backend reachable/i);
  });
});

describe('TransferForm', () => {
  it('blocks invalid input on the client', async () => {
    const fetchSpy = mockFetch({});
    render(<TransferForm />);
    await userEvent.click(screen.getByRole('button', { name: /submit simulated transfer/i }));
    expect(screen.getAllByText('Use format ACC000000001')).toHaveLength(2);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits a valid transfer and shows the simulated outcome', async () => {
    mockFetch({
      '/api/v1/transfers': respond(201, {
        transferId: 'TXN0000010001', status: 'PENDING', reason: 'High-value transfer held for manual review',
        fromAccountId: 'ACC000000001', toAccountId: 'ACC000000002', amount: 250000, currency: 'INR',
        simulated: true, notice: 'SIMULATED transfer for training.',
      }),
    });
    render(<TransferForm />);
    await userEvent.type(screen.getByPlaceholderText('ACC000000001'), 'ACC000000001');
    await userEvent.type(screen.getByPlaceholderText('ACC000000002'), 'ACC000000002');
    await userEvent.type(screen.getByPlaceholderText('1500.00'), '250000');
    await userEvent.click(screen.getByRole('button', { name: /submit simulated transfer/i }));

    const result = await screen.findByTestId('transfer-result');
    expect(result).toHaveTextContent('PENDING');
    expect(result).toHaveTextContent('TXN0000010001');
  });
});

describe('ServiceHealth', () => {
  it('reports UP and DOWN services', async () => {
    mockFetch({
      '/backend-health/customer-api': { status: 'UP' },
      '/backend-health/account-api': { status: 'UP' },
      '/backend-health/transaction-api': respond(503, { status: 'DOWN' }),
      '/backend-info/customer-api': { version: '1.0.0', buildNumber: '7', gitCommit: 'aaaaaaa1', environment: 'DEV' },
      '/backend-info/account-api': {
        version: '1.0.0', buildNumber: '8', gitCommit: 'bbbbbbb2', environment: 'DEV',
        dependencies: { 'customer-api': 'UP' },
      },
    });
    render(<ServiceHealth frontend={{ version: '1.0.0', buildNumber: '1', gitCommit: 'ccccccc', environment: 'DEV' }} />);
    await waitFor(() => expect(screen.getByTestId('health-transaction-api')).toHaveTextContent('DOWN'));
    expect(screen.getByTestId('health-customer-api')).toHaveTextContent('UP');
    expect(screen.getByTestId('health-account-api')).toHaveTextContent('8');
    expect(screen.getByText(/account-api → customer-api/)).toBeInTheDocument();
  });
});
