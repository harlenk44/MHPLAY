import type {
  AnimalitoEntry,
  DrawResult,
  HierarchyNode,
  LotteryProduct,
  PrinterSettings,
  Role,
  SalesReportResponse,
  Ticket,
} from '../shared/animalitos';

// Session token held strictly in memory (never in localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as {error?: string}).error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => apiFetch<{needsSetup: boolean; hasEnvPasscode: boolean}>('/api/auth/status'),

  setupSuperbanca: (payload: {
    superbancaName: string;
    username: string;
    password: string;
    seedStarterNetwork: boolean;
  }) =>
    apiFetch<{token: string; user: HierarchyNode}>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (username: string, password: string, portal?: 'banca' | 'taquilla') =>
    apiFetch<{token: string; user: HierarchyNode}>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({username, password, portal}),
    }),

  logout: () => apiFetch<{ok: boolean}>('/api/auth/logout', {method: 'POST'}),

  getHierarchy: () => apiFetch<{nodes: HierarchyNode[]}>('/api/hierarchy'),

  createNode: (payload: {
    name: string;
    role: Role;
    parent_id: number;
    username: string;
    password: string;
    commission_pct: number;
    max_bet_limit: number;
  }) =>
    apiFetch<{node: HierarchyNode}>('/api/hierarchy', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateNode: (
    id: number,
    payload: Partial<{
      name: string;
      commission_pct: number;
      max_bet_limit: number;
      active: boolean;
      password: string;
    }>
  ) =>
    apiFetch<{node: HierarchyNode}>(`/api/hierarchy/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getProducts: () => apiFetch<{products: LotteryProduct[]}>('/api/products'),

  createProduct: (payload: {
    name: string;
    code: string;
    payout_multiplier: number;
    animal_set: 'standard_38' | 'extended_77' | 'custom';
    animals?: AnimalitoEntry[];
    draw_times: string[];
    close_minutes_before: number;
    min_bet: number;
    max_bet: number;
    currency: string;
  }) =>
    apiFetch<{product: LotteryProduct}>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (
    id: number,
    payload: Partial<{
      name: string;
      payout_multiplier: number;
      active: boolean;
      min_bet: number;
      max_bet: number;
      currency: string;
      draw_times: string[];
    }>
  ) =>
    apiFetch<{product: LotteryProduct}>(`/api/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getTickets: (params?: {status?: string; from?: string; to?: string; agency_id?: number; search?: string}) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.agency_id) qs.set('agency_id', String(params.agency_id));
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{tickets: Ticket[]}>(`/api/tickets${suffix}`);
  },

  createTicket: (payload: {
    agency_id?: number;
    items: {
      product_id: number;
      draw_date: string;
      draw_time: string;
      animal_number: string;
      amount: number;
    }[];
  }) =>
    apiFetch<{ticket: Ticket}>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyTicket: (q: string) =>
    apiFetch<{ticket: Ticket}>(`/api/tickets/verify?q=${encodeURIComponent(q)}`),

  payTicket: (id: number) =>
    apiFetch<{ticket: Ticket}>(`/api/tickets/${id}/pay`, {method: 'POST'}),

  voidTicket: (id: number, reason: string) =>
    apiFetch<{ticket: Ticket}>(`/api/tickets/${id}/void`, {
      method: 'POST',
      body: JSON.stringify({reason}),
    }),

  getDraws: (params?: {date?: string; product_id?: number}) => {
    const qs = new URLSearchParams();
    if (params?.date) qs.set('date', params.date);
    if (params?.product_id) qs.set('product_id', String(params.product_id));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{draws: DrawResult[]}>(`/api/draws${suffix}`);
  },

  publishDraw: (payload: {
    product_id: number;
    draw_date: string;
    draw_time: string;
    winning_number: string;
  }) =>
    apiFetch<{draw: DrawResult}>('/api/draws', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReports: (from: string, to: string) =>
    apiFetch<SalesReportResponse>(
      `/api/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),

  getPrinterSettings: () => apiFetch<{settings: PrinterSettings}>('/api/settings/printer'),

  savePrinterSettings: (payload: Omit<PrinterSettings, 'node_id'>) =>
    apiFetch<{settings: PrinterSettings}>('/api/settings/printer', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
