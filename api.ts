import type { CrawlReport, ScanHistoryItem, ScanReport, UserPublic } from '@/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getMe: () => request<{ user: UserPublic | null }>('/api/auth/me'),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: UserPublic }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: UserPublic }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),

  updateProfile: (payload: { name: string }) =>
    request<{ user: UserPublic }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  runScan: (payload: { mode: 'url'; url: string } | { mode: 'html'; html: string }) =>
    request<{ report: ScanReport }>('/api/scans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runCrawl: (payload: { url: string; maxPages?: number }) =>
    request<{ crawl: CrawlReport }>('/api/crawl', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listScans: () => request<{ scans: ScanHistoryItem[] }>('/api/scans'),

  getScan: (id: string) => request<{ report: ScanReport }>(`/api/scans/${encodeURIComponent(id)}`),

  deleteScan: (id: string) =>
    request<{ ok: boolean }>(`/api/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
