const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || '';

function normalizeApiBaseUrl(rawUrl, isProd) {
  if (!rawUrl) {
    return isProd ? null : '/api';
  }

  let cleaned = rawUrl.replace(/\/+$/, '');

  // If someone configured a full origin without /api (e.g. https://app.onrender.com),
  // append /api; if /api was duplicated (/api/api), collapse it to /api.
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      const pathname = parsed.pathname.replace(/\/+$/, '');
      if (isProd && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        return { error: 'VITE_API_BASE_URL cannot point to localhost in production.' };
      }
      if (!pathname) {
        parsed.pathname = '/api';
      } else if (/(\/api){2,}$/i.test(pathname)) {
        parsed.pathname = pathname.replace(/(\/api)+$/i, '/api');
      } else {
        parsed.pathname = pathname;
      }
      cleaned = parsed.toString().replace(/\/+$/, '');
    } catch {
      return { error: 'VITE_API_BASE_URL is not a valid URL.' };
    }
  } else {
    if (isProd) {
      return {
        error:
          'VITE_API_BASE_URL must be a full https:// backend URL in production (relative paths hit the static host).',
      };
    }
    cleaned = cleaned.replace(/(\/api)+$/i, '/api');
  }

  return cleaned;
}

const resolvedBase = normalizeApiBaseUrl(configuredApiBaseUrl, import.meta.env.PROD);

export function getApiBaseUrl() {
  if (!resolvedBase) {
    throw new ApiError(
      'Production API URL is not configured. Set VITE_API_BASE_URL to your deployed Render backend URL (ending in /api) and redeploy.',
      0
    );
  }
  if (typeof resolvedBase === 'object' && resolvedBase.error) {
    throw new ApiError(resolvedBase.error, 0);
  }
  return resolvedBase;
}

export function buildApiUrl(endpoint) {
  const base = getApiBaseUrl();
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const dedupedEndpoint =
    base.endsWith('/api') && (normalizedEndpoint === '/api' || normalizedEndpoint.startsWith('/api/'))
      ? normalizedEndpoint.slice(4) || '/'
      : normalizedEndpoint;
  return `${base}${dedupedEndpoint}`;
}

function getSafeEndpointLabel(url) {
  try {
    if (/^https?:\/\//i.test(url)) {
      const parsed = new URL(url);
      return `${parsed.origin}${parsed.pathname}`;
    }
  } catch {
    // Fallback to stripping query params
  }
  return String(url).split('?')[0];
}

let serverTimeOffsetMs = 0;

export function getServerNowMs() {
  return Date.now() + serverTimeOffsetMs;
}

export class ApiError extends Error {
  constructor(message, status, details = null, meta = {}) {
    super(message);
    this.status = status;
    this.details = details;
    this.endpoint = meta.endpoint || null;
    this.method = meta.method || null;
  }
}

export function getStoredToken() {
  return localStorage.getItem('knowu_token') || localStorage.getItem('prepmetric_token');
}

export function setStoredToken(token) {
  localStorage.setItem('knowu_token', token);
  localStorage.removeItem('prepmetric_token');
}

export function clearStoredToken() {
  localStorage.removeItem('knowu_token');
  localStorage.removeItem('prepmetric_token');
}

export function getAuthHeaders(extraHeaders = {}, isFormData = false) {
  const token = getStoredToken();
  return {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

export async function apiRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const url = buildApiUrl(endpoint);
  const safeEndpoint = getSafeEndpointLabel(url);
  const isFormData = options.body instanceof FormData;
  const headers = getAuthHeaders(options.headers, isFormData);

  let response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
    });
  } catch {
    throw new ApiError(
      'Network or CORS error: unable to reach the KnowU API server. Please verify the backend is running and allows this origin.',
      0,
      null,
      { endpoint: safeEndpoint, method }
    );
  }

  const serverDateHeader = response.headers.get('date');
  if (serverDateHeader) {
    const serverMs = Date.parse(serverDateHeader);
    if (Number.isFinite(serverMs)) {
      serverTimeOffsetMs = serverMs - Date.now();
    }
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const fallbackMessage =
      response.status === 404
        ? `API endpoint not found (404) at ${safeEndpoint}. Verify VITE_API_BASE_URL points to the deployed backend /api route.`
        : `Request failed with status ${response.status}`;

    throw new ApiError(
      payload?.message || fallbackMessage,
      response.status,
      payload?.details || null,
      { endpoint: safeEndpoint, method }
    );
  }

  return payload ?? {};
}

export function uploadRequest(endpoint, formData, { onProgress, method = 'POST' } = {}) {
  return new Promise((resolve, reject) => {
    let url;
    try {
      url = buildApiUrl(endpoint);
    } catch (err) {
      reject(err);
      return;
    }

    const safeEndpoint = getSafeEndpointLabel(url);
    const upperMethod = method.toUpperCase();
    const xhr = new XMLHttpRequest();
    xhr.open(upperMethod, url);

    const token = getStoredToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (!onProgress) return;
      if (event.lengthComputable && event.total > 0) {
        const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      let payload = null;
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(100);
        resolve(payload ?? {});
      } else {
        reject(
          new ApiError(
            payload?.message || `Upload failed with status ${xhr.status}`,
            xhr.status,
            payload?.details || null,
            { endpoint: safeEndpoint, method: upperMethod }
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new ApiError(
          'Network or CORS error while uploading file. Please check your connection.',
          0,
          null,
          { endpoint: safeEndpoint, method: upperMethod }
        )
      );
    };

    xhr.onabort = () => {
      reject(new ApiError('Upload was cancelled.', 0, null, { endpoint: safeEndpoint, method: upperMethod }));
    };

    xhr.send(formData);
  });
}

export async function downloadRequest(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const url = buildApiUrl(endpoint);
  const safeEndpoint = getSafeEndpointLabel(url);
  const headers = getAuthHeaders(options.headers, true);

  let response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      headers,
    });
  } catch {
    throw new ApiError(
      'Network or CORS error while downloading file from the KnowU API.',
      0,
      null,
      { endpoint: safeEndpoint, method }
    );
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(
      payload?.message || `Download failed with status ${response.status}`,
      response.status,
      payload?.details || null,
      { endpoint: safeEndpoint, method }
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
  const filename = match ? decodeURIComponent(match[1].replace(/"/g, '').trim()) : null;

  return {
    blob,
    filename,
    contentType: response.headers.get('content-type') || '',
  };
}
