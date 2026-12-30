const API_BASE = '/api';
export const TOKEN_STORAGE_KEY = 'vericase_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota/privacy errors
  }
}

function authHeaders() {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export function registerUser({ name, email, password, role }) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, role }),
  });
}

export function loginUser({ email, password }) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchMe() {
  return request('/auth/me');
}

export function fetchCases() {
  return request('/cases');
}

export function analyzeCase(caseId) {
  return request(`/cases/${encodeURIComponent(caseId)}/analyze`, {
    method: 'POST',
  });
}

export function submitDecision(findingId, { decision, reason = '', reviewer = 'PV Reviewer (Demo)' }) {
  return request(`/findings/${encodeURIComponent(findingId)}/decision`, {
    method: 'POST',
    body: JSON.stringify({ decision, reason, reviewer }),
  });
}

export function fetchAuditLog(caseId = '') {
  const query = caseId ? `?case_id=${encodeURIComponent(caseId)}` : '';
  return request(`/audit${query}`);
}

export function fetchMetrics() {
  return request('/metrics');
}

export async function uploadCaseDocument(formData) {
  const res = await fetch(`${API_BASE}/cases/upload`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });

  if (!res.ok) {
    let message = `Upload failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return res.json();
}
