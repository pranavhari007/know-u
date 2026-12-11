const crypto = require('node:crypto');
const XLSX = require('xlsx');
const Category = require('../models/Category');
const Topic = require('../models/Topic');
const Question = require('../models/Question');
const AppError = require('../utils/AppError');
const { parseCSV } = require('../utils/csvParser');

const MAX_ROWS = 1000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const HEADERS = ['questionText', 'category', 'topic', 'difficulty', 'questionType', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer', 'explanation', 'marks', 'negativeMarks', 'company'];
const sessions = new Map();
const completed = new Map();
let confirmationQueue = Promise.resolve();
const DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const TYPES = new Set(['mcq_single', 'mcq_multiple']);

function issue(errors, row, field, message) { errors.push({ row, field, message }); }
function normalize(value) { return String(value ?? '').trim(); }
function fingerprint(questionText, categoryId, topicId) {
  return `${String(categoryId)}:${String(topicId)}:${normalize(questionText).toLocaleLowerCase()}`;
}

function parseUpload({ buffer, originalName, csvText }) {
  if (csvText !== undefined) {
    if (typeof csvText !== 'string' || Buffer.byteLength(csvText, 'utf8') > MAX_FILE_BYTES) throw new AppError('CSV content exceeds the 5 MB upload limit.', 413);
    return parseCSV(csvText);
  }
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new AppError('Upload a .csv or .xlsx file.', 400);
  if (buffer.length > MAX_FILE_BYTES) throw new AppError('File exceeds the 5 MB upload limit.', 413);
  const ext = (originalName || '').toLowerCase().split('.').pop();
  if (ext === 'csv') {
    const text = buffer.toString('utf8');
    if (text.includes('\u0000')) throw new AppError('File content does not match a CSV file.', 400);
    return parseCSV(text);
  }
  if (ext !== 'xlsx') throw new AppError('Only .xlsx and .csv files are supported.', 400);
  // XLSX is a ZIP container; this signature rejects renamed CSVs and other file types.
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b || ![0x03, 0x05, 0x07].includes(buffer[2])) {
    throw new AppError('File content does not match an Excel .xlsx workbook.', 400);
  }
  let workbook;
  try { workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false, raw: false }); }
  catch { throw new AppError('Excel workbook could not be parsed.', 400); }
  const sheet = workbook.Sheets.Questions || workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new AppError('Workbook has no worksheet data.', 400);
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false });
  if (!matrix.length) return { headers: [], rows: [] };
  const headers = matrix[0].map((v) => normalize(v));
  const rows = matrix.slice(1).map((cells, index) => {
    const obj = { _rowNumber: index + 2 };
    headers.forEach((header, i) => { obj[header] = normalize(cells[i]); });
    return obj;
  }).filter((row) => headers.some((header) => normalize(row[header]) !== ''));
  return { headers, rows };
}

async function validateRows(parsed, userId) {
  const { headers, rows } = parsed;
  if (!rows.length) throw new AppError('The uploaded file contains no data rows.', 400);
  if (rows.length > MAX_ROWS) throw new AppError(`Maximum ${MAX_ROWS} data rows are allowed per import.`, 413);
  const effectiveHeaders = headers.includes('company') ? headers : headers.includes('tags') ? [...headers, 'company'] : headers;
  const missing = HEADERS.filter((header) => !effectiveHeaders.includes(header));
  if (missing.length) throw new AppError('Required template headers are missing.', 400, missing.map((field) => ({ field, message: 'Header is required.' })));

  const [categories, topics, existing] = await Promise.all([Category.find({}), Topic.find({}), Question.find({}, 'questionText category topic')]);
  const categoryMap = new Map();
  categories.forEach((c) => { categoryMap.set(c.name.toLowerCase(), c); categoryMap.set(String(c._id), c); });
  const topicMap = new Map();
  topics.forEach((t) => { topicMap.set(`${t.category}:${t.name.toLowerCase()}`, t); topicMap.set(`${t.category}:${String(t._id)}`, t); });
  const seen = new Set(existing.map((q) => fingerprint(q.questionText, q.category, q.topic)));
  const validDocs = [];
  const errors = [];
  const duplicates = [];
  const rowResults = [];

  for (const row of rows) {
    const rowNum = row._rowNumber;
    if (/^sample row\s*[—-]/i.test(normalize(row.questionText))) {
      rowResults.push({ row: rowNum, status: 'sample' });
      continue;
    }
    const rowErrors = [];
    const text = normalize(row.questionText);
    const categoryText = normalize(row.category);
    const topicText = normalize(row.topic);
    const category = categoryMap.get(categoryText.toLowerCase());
    if (!text) issue(rowErrors, rowNum, 'questionText', 'Required field is empty.');
    if (!categoryText) issue(rowErrors, rowNum, 'category', 'Required field is empty.');
    else if (!category) issue(rowErrors, rowNum, 'category', `Category "${categoryText}" was not found.`);
    const topic = category && topicMap.get(`${category._id}:${topicText.toLowerCase()}`);
    if (!topicText) issue(rowErrors, rowNum, 'topic', 'Required field is empty.');
    else if (category && !topic) issue(rowErrors, rowNum, 'topic', `Topic "${topicText}" was not found under category "${category.name}".`);

    const difficulty = normalize(row.difficulty).toLowerCase();
    const questionType = normalize(row.questionType).toLowerCase();
    const correctAnswer = normalize(row.correctAnswer).toUpperCase().split('|').map((v) => v.trim()).filter(Boolean);
    if (!difficulty) issue(rowErrors, rowNum, 'difficulty', 'Required field is empty.');
    else if (!DIFFICULTIES.has(difficulty)) issue(rowErrors, rowNum, 'difficulty', 'Must be easy, medium, or hard.');
    if (!questionType) issue(rowErrors, rowNum, 'questionType', 'Required field is empty.');
    else if (!TYPES.has(questionType)) issue(rowErrors, rowNum, 'questionType', 'Must be mcq_single or mcq_multiple.');
    if (!correctAnswer.length) issue(rowErrors, rowNum, 'correctAnswer', 'Required field is empty.');
    const options = ['A', 'B', 'C', 'D'].map((label) => ({ label, text: normalize(row[`option${label}`]) }));
    const filled = options.filter((o) => o.text);
    if (questionType.startsWith('mcq')) {
      if (filled.length < 2) issue(rowErrors, rowNum, 'options', 'MCQ requires at least two non-empty options.');
      if (new Set(correctAnswer).size !== correctAnswer.length || correctAnswer.some((a) => !filled.some((o) => o.label === a))) issue(rowErrors, rowNum, 'correctAnswer', 'Answer must name existing option labels A-D, separated by | for multiple answers.');
      if (questionType === 'mcq_single' && correctAnswer.length !== 1) issue(rowErrors, rowNum, 'correctAnswer', 'Single-answer MCQ requires exactly one correct option.');
      if (questionType === 'mcq_multiple' && correctAnswer.length < 2) issue(rowErrors, rowNum, 'correctAnswer', 'Multiple-answer MCQ requires at least two correct options.');
    }
    const marksRaw = normalize(row.marks);
    const negativeRaw = normalize(row.negativeMarks);
    const marks = marksRaw === '' ? 1 : Number(marksRaw);
    const negativeMarks = negativeRaw === '' ? 0.25 : Number(negativeRaw);
    if (marksRaw !== '' && (!Number.isFinite(marks) || marks <= 0)) issue(rowErrors, rowNum, 'marks', 'Must be a positive number.');
    if (negativeRaw !== '' && (!Number.isFinite(negativeMarks) || negativeMarks < 0)) issue(rowErrors, rowNum, 'negativeMarks', 'Must be a non-negative number.');
    if (rowErrors.length) { errors.push(...rowErrors); rowResults.push({ row: rowNum, status: 'invalid' }); continue; }

    const key = fingerprint(text, category._id, topic._id);
    if (seen.has(key)) {
      const duplicate = { row: rowNum, field: 'questionText', message: 'Duplicate question for this category and topic; duplicate rows are skipped.' };
      duplicates.push(duplicate); errors.push(duplicate); rowResults.push({ row: rowNum, status: 'duplicate' }); continue;
    }
    seen.add(key);
    validDocs.push({
      questionText: text, category: category._id, topic: topic._id, difficulty, questionType,
      options: filled.map((o) => ({ ...o, isCorrect: correctAnswer.includes(o.label) })),
      correctAnswer: questionType === 'mcq_single' ? correctAnswer[0] : correctAnswer,
      explanation: normalize(row.explanation), marks, negativeMarks,
      tags: normalize(row.company || row.tags).split('|').map((tag) => tag.trim()).filter(Boolean),
      status: 'published', createdBy: userId || null,
    });
    rowResults.push({ row: rowNum, status: 'valid' });
  }
  return { validDocs, errors, duplicates, rowResults, totalRows: rows.length };
}

async function previewImport(file, userId) {
  const validated = await validateRows(parseUpload(file), userId);
  const batchId = crypto.randomUUID();
  sessions.set(batchId, { ...validated, createdAt: Date.now() });
  // Bound process memory and expire previews after one hour.
  for (const [key, session] of sessions) if (Date.now() - session.createdAt > 3600000) sessions.delete(key);
  return report(batchId, validated, 0, true);
}

function report(batchId, result, importedCount, preview) {
  const invalidCount = result.rowResults.filter((r) => r.status === 'invalid').length;
  const skippedCount = result.rowResults.filter((r) => ['invalid', 'duplicate', 'sample'].includes(r.status)).length;
  return { batchId, preview, totalRows: result.totalRows, validRows: result.validDocs.length, importedRows: importedCount,
    invalidRows: invalidCount, duplicateRows: result.duplicates.length, skippedRows: skippedCount,
    errors: result.errors, rowResults: result.rowResults,
    sample: result.validDocs.slice(0, 5).map((d) => ({ questionText: d.questionText, category: d.category, topic: d.topic, difficulty: d.difficulty, questionType: d.questionType })) };
}

async function confirmImportUnlocked(batchId) {
  if (completed.has(batchId)) return completed.get(batchId);
  const session = sessions.get(batchId);
  if (!session) throw new AppError('Import preview not found or expired.', 404);
  if (Date.now() - session.createdAt > 3600000) {
    sessions.delete(batchId);
    throw new AppError('Import preview not found or expired.', 404);
  }
  // Recheck duplicates to account for questions added after preview.
  const docs = [];
  const errors = [...session.errors];
  const rowResults = [...session.rowResults];
  const known = new Set((await Question.find({}, 'questionText category topic')).map((q) => fingerprint(q.questionText, q.category, q.topic)));
  session.validDocs.forEach((doc, index) => {
    const key = fingerprint(doc.questionText, doc.category, doc.topic);
    if (known.has(key)) {
      const row = session.rowResults.filter((r) => r.status === 'valid')[index]?.row;
      errors.push({ row, field: 'questionText', message: 'Duplicate question already exists; row skipped.' });
      const result = rowResults.find((r) => r.row === row); if (result) result.status = 'duplicate';
    } else { known.add(key); docs.push(doc); }
  });

  // Ordered writes stop at first failure. If one occurs, delete inserted IDs before returning.
  const insertedIds = [];
  try {
    for (const doc of docs) {
      const inserted = await Question.create(doc);
      insertedIds.push(inserted._id);
    }
  } catch (error) {
    if (insertedIds.length) await Question.deleteMany({ _id: { $in: insertedIds } });
    throw new AppError('Import failed and all inserted rows were rolled back. Preview a corrected file and retry.', 400);
  }
  const result = { ...report(batchId, { ...session, errors, rowResults, validDocs: docs }, insertedIds.length, false),
    validRows: session.validDocs.length, duplicateRows: rowResults.filter((r) => r.status === 'duplicate').length,
    skippedRows: rowResults.filter((r) => ['invalid', 'duplicate', 'sample'].includes(r.status)).length };
  sessions.delete(batchId); completed.set(batchId, result);
  if (completed.size > 100) completed.delete(completed.keys().next().value);
  return result;
}

function confirmImport(batchId) {
  const operation = () => confirmImportUnlocked(batchId);
  const result = confirmationQueue.then(operation, operation);
  confirmationQueue = result.catch(() => {});
  return result;
}

function makeTemplate() {
  const wb = XLSX.utils.book_new();
  const sample = [['Sample row — replace or delete before import', 'Quantitative Aptitude', 'Percentages & Profit Loss', 'easy', 'mcq_single', '20', '25', '30', '40', 'B', 'Sample only: 20% of 100 is 20.', '1', '0.25', 'Sample company']];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([HEADERS, ...sample]), 'Questions');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['Instructions'], ['Delete the clearly marked sample row before uploading, or edit it with real data.'],
    ['Use category and topic names exactly as configured in the platform.'], ['difficulty: easy, medium, hard.'],
    ['questionType: mcq_single or mcq_multiple.'], ['correctAnswer: option label A-D; use A|C for multiple answers.'],
    ['Provide at least two options for each MCQ; leave unused option columns blank.'],
    ['marks must be positive; negativeMarks must be zero or positive.'], ['company supports multiple tags separated with |.'],
    [`Maximum ${MAX_ROWS} question rows; duplicates are skipped. No rows are saved until an admin confirms the preview.`],
  ]), 'Instructions');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function errorsCSV(batchId) {
  const result = completed.get(batchId) || sessions.get(batchId);
  if (!result) throw new AppError('Import report not found or expired.', 404);
  const errors = result.errors || [];
  const quote = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return ['row,field,message', ...errors.map((e) => [e.row, e.field, e.message].map(quote).join(','))].join('\r\n');
}

// Backward-compatible CSV entry point: dryRun previews only; commit uses the same validation workflow.
async function importQuestionsFromCSV({ csvText, dryRun = false, userId = null }) {
  const preview = await previewImport({ csvText }, userId);
  if (dryRun) return { ...preview, dryRun: true, insertedCount: 0, errorCount: preview.errors.length };
  const committed = await confirmImport(preview.batchId);
  return { ...committed, dryRun: false, insertedCount: committed.importedRows, errorCount: committed.errors.length };
}

module.exports = { previewImport, confirmImport, makeTemplate, errorsCSV, importQuestionsFromCSV, MAX_FILE_BYTES, MAX_ROWS };
