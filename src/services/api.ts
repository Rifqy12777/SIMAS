import {
  IncomingLetter,
  OutgoingLetter,
  Disposition,
  SchoolSettings,
  LetterType,
  LetterTemplate,
  User,
  NotificationItem,
  ActivityLogItem,
  ArchiveRecord
} from '../types';

const BASE_URL = '/api/v1';

// In-memory access token only (never persisted to localStorage/sessionStorage).
// HttpOnly cookie 'simas_session' handles session persistence across page reloads.
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

function buildQuery(params?: Record<string, string | undefined>): string {
  if (!params) return '';
  const clean = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      clean.set(k, v);
    }
  });
  const str = clean.toString();
  return str ? `?${str}` : '';
}

async function fetchJSON<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${BASE_URL}${url}`, {
    ...options,
    credentials: 'include',
    headers
  });

  if (res.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/me')) {
    accessToken = null;
    window.dispatchEvent(new CustomEvent('simas:unauthorized'));
  }

  if (!res.ok) {
    let errorMsg = `HTTP Error ${res.status}`;
    try {
      const errData = await res.json();
      errorMsg = errData.error || errData.message || errorMsg;
    } catch {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export interface UploadResponse {
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
}

export const api = {
  // Auth
  login: (data: { username: string; password: string }) =>
    fetchJSON<{ token: string; user: User }>(`/auth/login`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  getMe: () => fetchJSON<{ user: User }>(`/auth/me`),
  logout: () => fetchJSON<{ message: string }>(`/auth/logout`, { method: 'POST' }),
  changePassword: (data: { old_password: string; new_password: string }) =>
    fetchJSON<{ message: string }>(`/auth/change-password`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // File Upload with progress
  uploadFile: (
    payload: { file_name: string; mime_type: string; data_base64: string },
    onProgress?: (percent: number) => void
  ): Promise<UploadResponse> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${BASE_URL}/uploads`, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (accessToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      }

      xhr.upload.onprogress = evt => {
        if (evt.lengthComputable && onProgress) {
          const pct = Math.min(95, Math.round((evt.loaded / evt.total) * 100));
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        if (onProgress) onProgress(100);
        if (xhr.status === 401) {
          accessToken = null;
          window.dispatchEvent(new CustomEvent('simas:unauthorized'));
        }
        try {
          const body = JSON.parse(xhr.responseText || '{}');
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(body as UploadResponse);
          } else {
            reject(new Error(body.error || `Gagal mengunggah berkas (${xhr.status})`));
          }
        } catch {
          reject(new Error(`Gagal memproses respons unggahan (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error('Koneksi terputus saat mengunggah berkas.'));
      xhr.send(JSON.stringify(payload));
    });
  },

  // Settings
  getSchoolSettings: () => fetchJSON<SchoolSettings>(`/settings/school`),
  updateSchoolSettings: (data: Partial<SchoolSettings>) =>
    fetchJSON<SchoolSettings>(`/settings/school`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  // Letter Types
  getLetterTypes: () => fetchJSON<LetterType[]>(`/letter-types`),

  // Users
  getUsers: () => fetchJSON<User[]>(`/users`),
  createUser: (data: Partial<User> & { password?: string }) =>
    fetchJSON<User>(`/users`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  toggleUserStatus: (id: string) =>
    fetchJSON<{ id: string; is_active: boolean }>(`/users/${id}/status`, {
      method: 'PATCH'
    }),

  // Incoming Letters
  getIncomingLetters: (params?: {
    q?: string;
    status?: string;
    urgency?: string;
    letter_type_id?: string;
    date_from?: string;
    date_to?: string;
  }) => {
    const qStr = buildQuery(params);
    return fetchJSON<IncomingLetter[]>(`/incoming-letters${qStr}`);
  },
  getIncomingLetter: (id: string) => fetchJSON<IncomingLetter>(`/incoming-letters/${id}`),
  createIncomingLetter: (data: Partial<IncomingLetter>) =>
    fetchJSON<IncomingLetter>(`/incoming-letters`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateIncomingLetter: (id: string, data: Partial<IncomingLetter>) =>
    fetchJSON<IncomingLetter>(`/incoming-letters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteIncomingLetter: (id: string) =>
    fetchJSON<{ message: string }>(`/incoming-letters/${id}`, {
      method: 'DELETE'
    }),

  // Dispositions
  getDispositions: () => fetchJSON<Disposition[]>(`/dispositions`),
  createDisposition: (
    incomingLetterId: string,
    data: {
      instruction: string;
      priority: string;
      deadline?: string | null;
      recipient_ids: string[];
      sender_id?: string;
    }
  ) =>
    fetchJSON<Disposition>(`/incoming-letters/${incomingLetterId}/dispositions`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  addDispositionUpdate: (
    dispositionId: string,
    data: {
      user_id?: string;
      note: string;
      attachment_path?: string;
      is_completed?: boolean;
    }
  ) =>
    fetchJSON<{ message: string; disposition: Disposition }>(`/dispositions/${dispositionId}/updates`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  deleteDisposition: (id: string) =>
    fetchJSON<{ message: string }>(`/dispositions/${id}`, {
      method: 'DELETE'
    }),

  // Outgoing Letters
  getOutgoingLetters: (params?: { q?: string; status?: string }) => {
    const qStr = buildQuery(params);
    return fetchJSON<OutgoingLetter[]>(`/outgoing-letters${qStr}`);
  },
  getOutgoingLetter: (id: string) => fetchJSON<OutgoingLetter>(`/outgoing-letters/${id}`),
  createOutgoingLetter: (data: Partial<OutgoingLetter>) =>
    fetchJSON<OutgoingLetter>(`/outgoing-letters`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateOutgoingLetter: (id: string, data: Partial<OutgoingLetter>) =>
    fetchJSON<OutgoingLetter>(`/outgoing-letters/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteOutgoingLetter: (id: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}`, {
      method: 'DELETE'
    }),
  submitOutgoingLetter: (id: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}/submit`, {
      method: 'POST'
    }),
  reviewOutgoingLetter: (id: string, userId?: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId })
    }),
  approveOutgoingLetter: (id: string, userId?: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId })
    }),
  requestRevisionOutgoingLetter: (id: string, notes: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}/request-revision`, {
      method: 'POST',
      body: JSON.stringify({ notes })
    }),
  rejectOutgoingLetter: (id: string, notes: string) =>
    fetchJSON<{ message: string }>(`/outgoing-letters/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes })
    }),
  issueOutgoingLetter: (id: string, deptCode?: string) =>
    fetchJSON<{ message: string; reference_number: string }>(`/outgoing-letters/${id}/issue`, {
      method: 'POST',
      body: JSON.stringify({ dept_code: deptCode })
    }),

  // Templates
  getLetterTemplates: () => fetchJSON<LetterTemplate[]>(`/letter-templates`),

  // Reports
  getDashboardSummary: () =>
    fetchJSON<{
      total_incoming: number;
      total_outgoing: number;
      pending_approvals: number;
      active_dispositions: number;
      overdue_count: number;
      recent_activities: ActivityLogItem[];
      monthly_stats: Array<{ month: string; incoming: number; outgoing: number }>;
    }>(`/reports/summary`),

  // Notifications
  getNotifications: (_userId?: string) => fetchJSON<NotificationItem[]>(`/notifications`),
  markNotificationRead: (id: string) =>
    fetchJSON<{ message: string }>(`/notifications/${id}/read`, {
      method: 'PATCH'
    }),
  markAllNotificationsRead: (_userId?: string) =>
    fetchJSON<{ message: string }>(`/notifications/read-all`, {
      method: 'PATCH'
    }),

  // Archives
  getArchives: (params?: { q?: string; type?: string; year?: string }) => {
    const qStr = buildQuery(params);
    return fetchJSON<ArchiveRecord[]>(`/archives${qStr}`);
  },

  // Audit Logs
  getAuditLogs: () => fetchJSON<ActivityLogItem[]>(`/audit-logs`)
};
