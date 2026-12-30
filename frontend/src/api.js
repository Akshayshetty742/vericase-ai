const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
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
    throw new Error(message);
  }

  return res.json();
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
