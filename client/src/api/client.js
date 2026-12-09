const TOKEN_KEY = 'digilocker_auth_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (options.rawResponse) {
    if (!response.ok) {
      let message = 'Request failed';
      try {
        const errData = await response.json();
        message = errData.error || message;
      } catch {
        // ignore JSON parse failure on binary error
      }
      throw new Error(message);
    }
    return response;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Request failed');
    error.status = response.status;
    error.details = data.details;
    throw error;
  }
  return data;
}

export async function fetchDocumentBlobUrl(documentId, download = false) {
  const suffix = download ? '/download?download=1' : '/view';
  const res = await apiRequest(`/documents/${documentId}${suffix}`, { rawResponse: true });
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleString();
}
