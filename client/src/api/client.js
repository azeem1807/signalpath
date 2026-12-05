function buildQueryString(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      search.set(key, String(value).trim());
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, options = {}) {
  const res = await fetch(path, options);
  const contentType = res.headers.get('content-type') || '';
  let data = null;

  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    const text = await res.text().catch(() => '');
    data = text ? { message: text } : null;
  }

  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) ||
      `Request failed (${res.status} ${res.statusText || 'Error'})`;
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  return data;
}

function jsonOptions(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function fetchHealth() {
  return request('/api/health');
}

export function fetchSeedPreview(params = {}) {
  return request(`/api/seed-preview${buildQueryString(params)}`);
}

export function fetchProfile() {
  return request('/api/profile');
}

export function updateProfile(payload) {
  return request('/api/profile', jsonOptions('PUT', payload));
}

export function uploadResume({ file, rawText, replace = false } = {}) {
  if (file) {
    const formData = new FormData();
    formData.append('resume', file);
    if (replace) {
      formData.append('replace', 'true');
    }
    return request('/api/profile/resume', {
      method: 'POST',
      body: formData,
    });
  }

  return request('/api/profile/resume', jsonOptions('POST', { rawText, replace }));
}

export function fetchMatches(params = {}) {
  return request(`/api/matches${buildQueryString(params)}`);
}

export function fetchFounderDetail(id) {
  return request(`/api/founders/${encodeURIComponent(id)}`);
}

export function generateEmail({ founderId, tone = 'builder' }) {
  return request('/api/email/generate', jsonOptions('POST', { founderId, tone }));
}

export function sendTestEmail(payload) {
  return request('/api/email/test-send', jsonOptions('POST', payload));
}

export function fetchOutreach(params = {}) {
  return request(`/api/outreach${buildQueryString(params)}`);
}

export function createOutreach(payload) {
  return request('/api/outreach', jsonOptions('POST', payload));
}

export function updateOutreach(id, payload) {
  return request(`/api/outreach/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload));
}

export function deleteOutreach(id) {
  return request(`/api/outreach/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function importExcelSheet(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/api/startups/import-excel', {
    method: 'POST',
    body: formData,
  });
}

