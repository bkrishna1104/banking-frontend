// API client for the Operations Portal.
// All URLs are RELATIVE: the browser only ever talks to the NGINX container that served the page,
// and NGINX reverse-proxies /api/v1/* to the backend ClusterIP Services. No backend is exposed publicly.

const DEFAULT_TIMEOUT_MS = 10000;

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function request(path, { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
    }
    if (!response.ok) {
      const detail = data && (data.detail || data.title);
      throw new ApiError(detail || `Request failed with HTTP ${response.status}`, response.status, data);
    }
    return data;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') throw new ApiError('Request timed out', 0, null);
    throw new ApiError('Network error - is the backend reachable?', 0, null);
  } finally {
    clearTimeout(timer);
  }
}

const enc = encodeURIComponent;

export const api = {
  searchCustomers: (q, page = 0, size = 20) =>
    request(`/api/v1/customers?q=${enc(q || '')}&page=${page}&size=${size}`),
  getCustomer: (id) => request(`/api/v1/customers/${enc(id)}`),
  getKyc: (id) => request(`/api/v1/customers/${enc(id)}/kyc`),
  getCustomerAccounts: (id) => request(`/api/v1/accounts/by-customer/${enc(id)}`),
  getAccount: (id) => request(`/api/v1/accounts/${enc(id)}`),
  getBalance: (id) => request(`/api/v1/accounts/${enc(id)}/balance`),
  getTransactions: ({ accountId = '', status = '', page = 0, size = 20 } = {}) =>
    request(`/api/v1/transactions?accountId=${enc(accountId)}&status=${enc(status)}&page=${page}&size=${size}`),
  transfer: (payload) => request('/api/v1/transfers', { method: 'POST', body: payload }),
  // Health and info are proxied by NGINX to each backend's actuator / info endpoint.
  backendHealth: (service) => request(`/backend-health/${enc(service)}`, { timeoutMs: 4000 }),
  backendInfo: (service) => request(`/backend-info/${enc(service)}`, { timeoutMs: 4000 }),
  runtimeConfig: () => request('/runtime-config.json', { timeoutMs: 3000 }),
};

export const BACKEND_SERVICES = ['customer-api', 'account-api', 'transaction-api'];
