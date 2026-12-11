import { apiRequest, downloadRequest, uploadRequest } from './client';

export const QUESTION_DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export const QUESTION_TYPES = [
  { value: 'mcq_single', label: 'Single-answer MCQ' },
  { value: 'mcq_multiple', label: 'Multiple-answer MCQ' },
];

export function getQuestionTypeLabel(type) {
  const match = QUESTION_TYPES.find((item) => item.value === type);
  if (match) return match.label;
  if (type === 'numerical') return 'Numerical';
  if (type === 'true_false') return 'True / False';
  return type || 'Unknown';
}

/**
 * Extracts normalized uppercase option labels (e.g., ['A', 'C']) from a question record.
 */
export function parseCorrectAnswerList(question) {
  if (!question) return [];

  const raw = question.correctAnswer;
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim().toUpperCase()).filter(Boolean);
  }

  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[|,]/)
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean);
  }

  if (Array.isArray(question.options)) {
    return question.options
      .filter((opt) => opt.isCorrect && opt.label)
      .map((opt) => String(opt.label).trim().toUpperCase());
  }

  return [];
}

export function formatCorrectAnswer(question) {
  const answers = parseCorrectAnswerList(question);
  if (answers.length > 0) return answers.join(', ');
  if (question?.correctAnswer !== undefined && question?.correctAnswer !== null) {
    return String(question.correctAnswer);
  }
  return '—';
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(value) {
  const text = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function fetchCategories() {
  const res = await apiRequest('/categories');
  return res.data || [];
}

export async function fetchTopics(categoryId = '') {
  const query = categoryId ? `?category=${encodeURIComponent(categoryId)}` : '';
  const res = await apiRequest(`/topics${query}`);
  return res.data || [];
}

export async function fetchAdminQuestions(filters = {}) {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.search && filters.search.trim()) params.set('search', filters.search.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  if (filters.questionType) params.set('questionType', filters.questionType);
  if (filters.status) params.set('status', filters.status);

  const qs = params.toString();
  const res = await apiRequest(`/admin/questions${qs ? `?${qs}` : ''}`);
  return {
    items: res.items || [],
    pagination: res.pagination || {
      page: Number(filters.page) || 1,
      limit: Number(filters.limit) || 10,
      total: (res.items || []).length,
      pages: 1,
    },
  };
}

export async function fetchAdminQuestionById(id) {
  const res = await apiRequest(`/admin/questions/${encodeURIComponent(id)}`);
  return res.data;
}

export async function createAdminQuestion(payload) {
  const res = await apiRequest('/admin/questions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminQuestion(id, payload) {
  const res = await apiRequest(`/admin/questions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAdminQuestion(id) {
  const res = await apiRequest(`/admin/questions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return res;
}

export function downloadCsvTemplateFile() {
  const headers = [
    'questionText',
    'category',
    'topic',
    'difficulty',
    'questionType',
    'optionA',
    'optionB',
    'optionC',
    'optionD',
    'correctAnswer',
    'explanation',
    'marks',
    'negativeMarks',
    'company',
  ];
  const sampleRows = [
    [
      'What is 15% of 200?',
      'Quantitative Aptitude',
      'Percentages & Profit Loss',
      'easy',
      'mcq_single',
      '20',
      '25',
      '30',
      '35',
      'C',
      '0.15 * 200 = 30.',
      '1',
      '0.25',
      'TCS NQT|Infosys',
    ],
    [
      'Which of the following numbers are prime?',
      'Quantitative Aptitude',
      'Permutations & Probability',
      'medium',
      'mcq_multiple',
      '2',
      '4',
      '5',
      '9',
      'A|C',
      '2 and 5 have exactly two distinct divisors.',
      '2',
      '0.5',
      'Amazon|GATE',
    ],
  ];

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...sampleRows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, 'question-import-template.csv');
}

/**
 * Downloads the official Excel (.xlsx) template from the backend.
 * Falls back cleanly to CSV only if the backend endpoint returns 404/501.
 */
export async function downloadImportTemplate() {
  try {
    const { blob, filename } = await downloadRequest('/admin/questions/import/template.xlsx');
    const resolvedName = filename || 'question-import-template.xlsx';
    triggerBlobDownload(blob, resolvedName);
    return {
      source: 'backend',
      filename: resolvedName,
    };
  } catch (err) {
    if (err.status === 404 || err.status === 501) {
      downloadCsvTemplateFile();
      return {
        source: 'csv-fallback',
        filename: 'question-import-template.csv',
      };
    }
    throw err;
  }
}

function normalizeImportPayload(data = {}) {
  const errors = Array.isArray(data.errors)
    ? data.errors.map((err, idx) => ({
        row: err.row ?? err.rowNumber ?? idx + 1,
        field: err.field || err.column || 'Validation',
        message: err.message || err.error || 'Invalid row data',
      }))
    : [];

  const errorsByRow = new Map();
  errors.forEach((err) => {
    const key = Number(err.row);
    const list = errorsByRow.get(key) || [];
    list.push(`${err.field}: ${err.message}`);
    errorsByRow.set(key, list);
  });

  const sampleList = Array.isArray(data.sample)
    ? data.sample
    : Array.isArray(data.preview)
    ? data.preview
    : [];

  let rows = [];
  if (Array.isArray(data.rowResults) && data.rowResults.length > 0) {
    let validIdx = 0;
    rows = data.rowResults.map((entry) => {
      const rowNum = Number(entry.row);
      const status = entry.status || 'valid';
      const sampleItem = status === 'valid' ? sampleList[validIdx++] : null;
      const rowErrors = errorsByRow.get(rowNum) || [];

      let questionText = sampleItem?.questionText || '';
      if (!questionText) {
        if (status === 'sample') {
          questionText = 'Template sample row (automatically skipped)';
        } else if (status === 'valid') {
          questionText = 'Validated question row';
        } else if (status === 'duplicate') {
          questionText = 'Duplicate question row (skipped)';
        } else {
          questionText = 'Row failed validation';
        }
      }

      return {
        rowNumber: rowNum,
        status, // 'valid' | 'invalid' | 'duplicate' | 'sample'
        questionText,
        difficulty: sampleItem?.difficulty || '',
        questionType: sampleItem?.questionType || '',
        error: rowErrors.join(' | '),
      };
    });
  } else {
    const validPreview = sampleList.map((item, idx) => ({
      rowNumber: item.row ?? idx + 2,
      status: 'valid',
      questionText: item.questionText || 'Validated question row',
      difficulty: item.difficulty || 'medium',
      questionType: item.questionType || 'mcq_single',
      error: '',
    }));

    const invalidPreview = errors.map((err) => ({
      rowNumber: err.row,
      status: 'invalid',
      questionText: 'Row failed validation',
      difficulty: '',
      questionType: '',
      error: `${err.field}: ${err.message}`,
    }));

    rows = [...invalidPreview, ...validPreview].sort((a, b) => a.rowNumber - b.rowNumber);
  }

  const validCount = Number(data.validRows ?? data.validCount ?? 0);
  const invalidCount = Number(data.invalidRows ?? data.errorCount ?? errors.length);
  const duplicateCount = Number(data.duplicateRows ?? 0);
  const skippedCount = Number(data.skippedRows ?? invalidCount + duplicateCount);
  const insertedCount = Number(data.importedRows ?? data.insertedCount ?? 0);

  return {
    batchId: data.batchId || null,
    isPreview: Boolean(data.preview ?? data.dryRun),
    totalRows: Number(data.totalRows) || 0,
    validCount,
    invalidCount,
    duplicateCount,
    skippedCount,
    insertedCount,
    errorCount: errors.length,
    errors,
    rows,
  };
}

export async function previewImportQuestions(file, { onProgress } = {}) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await uploadRequest('/admin/questions/import/preview', formData, { onProgress });
  return normalizeImportPayload(res.data || res);
}

export async function confirmImportQuestions({ batchId } = {}) {
  const res = await apiRequest('/admin/questions/import/confirm', {
    method: 'POST',
    body: JSON.stringify({ batchId }),
  });
  return normalizeImportPayload(res.data || res);
}

export async function downloadImportErrorReport(batchId, fallbackErrors = []) {
  if (batchId) {
    try {
      const { blob, filename } = await downloadRequest(
        `/admin/questions/import/${encodeURIComponent(batchId)}/errors.csv`
      );
      triggerBlobDownload(blob, filename || 'question-import-errors.csv');
      return;
    } catch (err) {
      if (err.status !== 404 && fallbackErrors.length === 0) {
        throw err;
      }
    }
  }

  const headers = ['row', 'field', 'message'];
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...fallbackErrors.map((err) =>
      [err.row ?? '', err.field || 'Validation', err.message || ''].map(escapeCsvCell).join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  triggerBlobDownload(blob, `question-import-errors-${stamp}.csv`);
}
