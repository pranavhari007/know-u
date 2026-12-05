const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

let serverTimeOffsetMs = 0;

export function getServerNowMs() {
  return Date.now() + serverTimeOffsetMs;
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getAuthHeaders(extraHeaders = {}, isFormData = false) {
  const token = localStorage.getItem('prepmetric_token');
  return {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

export async function apiRequest(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = getAuthHeaders(options.headers, isFormData);

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const serverDateHeader = response.headers.get('date');
  if (serverDateHeader) {
    const serverMs = Date.parse(serverDateHeader);
    if (Number.isFinite(serverMs)) {
      serverTimeOffsetMs = serverMs - Date.now();
    }
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      payload.message || `Request failed with status ${response.status}`,
      response.status,
      payload.details || null
    );
  }

  return payload;
}

export function uploadRequest(endpoint, formData, { onProgress, method = 'POST' } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE_URL}${endpoint}`);

    const token = localStorage.getItem('prepmetric_token');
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
      let payload = {};
      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch {
        payload = {};
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(100);
        resolve(payload);
      } else {
        reject(
          new ApiError(
            payload.message || `Upload failed with status ${xhr.status}`,
            xhr.status,
            payload.details || null
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error while uploading file. Please check your connection.', 0));
    };

    xhr.onabort = () => {
      reject(new ApiError('Upload was cancelled.', 0));
    };

    xhr.send(formData);
  });
}

export async function downloadRequest(endpoint, options = {}) {
  const headers = getAuthHeaders(options.headers, true);
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new ApiError(
      payload.message || `Download failed with status ${response.status}`,
      response.status,
      payload.details || null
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
