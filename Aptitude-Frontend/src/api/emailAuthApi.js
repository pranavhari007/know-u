import { ApiError, apiRequest } from './client';

/**
 * Isolated integration layer for upcoming Codex backend email endpoints.
 * Never fabricates success: 404/501 responses surface an honest unavailability error.
 */
async function callEmailEndpoint(endpoint, payload, fallbackUnavailableMessage) {
  try {
    return await apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 501)) {
      const unavailableErr = new ApiError(fallbackUnavailableMessage, err.status, err.details);
      unavailableErr.isUnavailable = true;
      throw unavailableErr;
    }
    throw err;
  }
}

export function requestPasswordReset(email) {
  return callEmailEndpoint(
    '/auth/forgot-password',
    { email },
    'Password reset email service is not yet configured on the backend server.'
  );
}

export function confirmPasswordReset({ token, password }) {
  return callEmailEndpoint(
    '/auth/reset-password',
    { token, password },
    'Password reset confirmation endpoint is not yet configured on the backend server.'
  );
}

export function requestEmailVerification(email) {
  return callEmailEndpoint(
    '/auth/resend-verification',
    email ? { email } : {},
    'Email verification delivery is not yet configured on the backend server.'
  );
}

export function confirmEmailVerification(token) {
  return callEmailEndpoint(
    '/auth/verify-email',
    { token },
    'Email verification endpoint is not yet configured on the backend server.'
  );
}
