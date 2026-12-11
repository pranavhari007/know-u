import { apiRequest } from './client';

export const TEST_DIFFICULTIES = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export function formatDurationSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function isQuestionAnswered(answerItem) {
  if (!answerItem) return false;
  const sel = answerItem.selectedAnswer;
  if (Array.isArray(sel)) return sel.length > 0;
  return sel !== null && sel !== undefined && String(sel).trim() !== '';
}

export function formatAnswerLabels(value) {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : '—';
  }
  if (value !== null && value !== undefined && String(value).trim() !== '') {
    return String(value);
  }
  return '—';
}

// Public & Student Mock Test Catalog
export async function fetchPublicMockTests(filters = {}) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  const qs = params.toString();
  const res = await apiRequest(`/mock-tests${qs ? `?${qs}` : ''}`);
  return res.data || [];
}

// Student Attempts & Runner APIs
export async function startMockTestAttempt(testId) {
  const res = await apiRequest(`/student/mock-tests/${encodeURIComponent(testId)}/start`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchStudentAttempts(limit = 50) {
  const res = await apiRequest(`/student/attempts?limit=${encodeURIComponent(limit)}`);
  return res.data || [];
}

export async function fetchStudentAttempt(attemptId) {
  const res = await apiRequest(`/student/attempts/${encodeURIComponent(attemptId)}`);
  return res.data;
}

export async function saveAttemptAnswer(attemptId, payload) {
  const res = await apiRequest(`/student/attempts/${encodeURIComponent(attemptId)}/answers`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function submitStudentAttempt(attemptId) {
  const res = await apiRequest(`/student/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
  });
  return res.data;
}

// Admin Mock Test Management APIs
export async function fetchAdminMockTests() {
  const res = await apiRequest('/admin/mock-tests');
  return res.data || [];
}

export async function createAdminMockTest(payload) {
  const res = await apiRequest('/admin/mock-tests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminMockTest(id, payload) {
  const res = await apiRequest(`/admin/mock-tests/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function publishAdminMockTest(id) {
  const res = await apiRequest(`/admin/mock-tests/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
  });
  return res.data;
}

export async function archiveAdminMockTest(id) {
  const res = await apiRequest(`/admin/mock-tests/${encodeURIComponent(id)}/archive`, {
    method: 'POST',
  });
  return res.data;
}

export async function deleteAdminMockTest(id) {
  const res = await apiRequest(`/admin/mock-tests/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return res;
}
