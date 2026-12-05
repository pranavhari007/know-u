const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedIfEmpty } = require('../src/seed/seedData');
const { parseCSV } = require('../src/utils/csvParser');
const XLSX = require('xlsx');
const Question = require('../src/models/Question');

let mongoServer;
let baseUrl;
let server;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await seedIfEmpty();

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('PrepMetric Backend API Tests', () => {
  let studentToken = '';
  let adminToken = '';

  it('GET /api/health returns 200 and connected status', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.database, 'connected');
  });

  it('CORS exposes Date only to configured client origins', async () => {
    const allowedOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
    const response = await fetch(`${baseUrl}/health`, { headers: { Origin: allowedOrigin } });
    assert.equal(response.headers.get('access-control-allow-origin'), allowedOrigin);
    assert.match(response.headers.get('access-control-expose-headers') || '', /(?:^|,\s*)date(?:\s*,|$)/i);
    const rejectedOrigin = await fetch(`${baseUrl}/health`, { headers: { Origin: 'https://unapproved.example' } });
    assert.equal(rejectedOrigin.headers.get('access-control-allow-origin'), null);
  });

  it('Public endpoints expose categories, topics, and mock tests without auth', async () => {
    const [catRes, topicRes, testRes] = await Promise.all([
      fetch(`${baseUrl}/categories`),
      fetch(`${baseUrl}/topics`),
      fetch(`${baseUrl}/mock-tests`),
    ]);

    assert.equal(catRes.status, 200);
    assert.equal(topicRes.status, 200);
    assert.equal(testRes.status, 200);

    const catBody = await catRes.json();
    assert.ok(catBody.data.length >= 4);
  });

  it('Public question list strips correctAnswer, explanation, and option.isCorrect', async () => {
    const res = await fetch(`${baseUrl}/questions`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.items.length >= 1);

    const first = body.items[0];
    assert.equal(first.correctAnswer, undefined);
    assert.equal(first.explanation, undefined);
    assert.ok(Array.isArray(first.options));
    first.options.forEach((opt) => {
      assert.equal(opt.isCorrect, undefined);
    });
  });

  it('POST /api/auth/register ignores client-supplied admin role and registers as student', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Student',
        email: 'newstudent@example.com',
        password: 'Password123',
        role: 'admin',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.data.user.role, 'student');
    assert.ok(body.data.token);
    studentToken = body.data.token;
  });

  it('Student cannot access admin routes (403 Forbidden)', async () => {
    const res = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(res.status, 403);
    const questionRes = await fetch(`${baseUrl}/admin/questions` , { headers: { Authorization: `Bearer ${studentToken}` } });
    assert.equal(questionRes.status, 403);
  });

  it('Unauthenticated user cannot access student analytics (401 Unauthorized)', async () => {
    const res = await fetch(`${baseUrl}/student/analytics`);
    assert.equal(res.status, 401);
  });

  it('Admin can sign in, access overview, and dry-run/commit CSV question import', async () => {
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@prepmetric.dev',
        password: 'Admin@1234',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.data.user.role, 'admin');
    adminToken = loginBody.data.token;

    const overviewRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(overviewRes.status, 200);

    const csvText = [
      'questionText,category,topic,difficulty,questionType,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,tags',
      '"What is 25% of 400?",Quantitative Aptitude,Percentages & Profit Loss,easy,mcq_single,80,100,120,140,B,"0.25 * 400 = 100",1,0.25,TCS NQT',
    ].join('\n');

    const importRes = await fetch(`${baseUrl}/admin/questions/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ csvText, dryRun: false }),
    });
    assert.equal(importRes.status, 201);
    const importBody = await importRes.json();
    assert.equal(importBody.data.insertedCount, 1);
    assert.equal(importBody.data.errorCount, 0);
  });

  it('Admin can create, read, update, and delete questions while public detail hides answers', async () => {
    const categories = await (await fetch(`${baseUrl}/categories`)).json();
    const topics = await (await fetch(`${baseUrl}/topics`)).json();
    const category = categories.data[0];
    const topic = topics.data.find((t) => String(t.category?._id || t.category) === String(category._id || category.id)) || topics.data[0];
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
    const created = await fetch(`${baseUrl}/admin/questions`, { method: 'POST', headers, body: JSON.stringify({
      questionText: 'Phase2 CRUD unique question?', category: category._id || category.id, topic: topic._id || topic.id,
      difficulty: 'easy', questionType: 'mcq_single', options: [{ label: 'A', text: 'yes' }, { label: 'B', text: 'no' }],
      correctAnswer: 'A', explanation: 'Private explanation', marks: 1, negativeMarks: 0.25, tags: ['TestCo'], status: 'published',
    }) });
    assert.equal(created.status, 201);
    const q = (await created.json()).data;
    const publicDetail = await (await fetch(`${baseUrl}/questions/${q._id}`)).json();
    assert.equal(publicDetail.data.correctAnswer, undefined);
    assert.equal(publicDetail.data.explanation, undefined);
    assert.equal((await fetch(`${baseUrl}/admin/questions/${q._id}`, { headers })).status, 200);
    const updated = await fetch(`${baseUrl}/admin/questions/${q._id}`, { method: 'PUT', headers, body: JSON.stringify({ difficulty: 'hard' }) });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).data.difficulty, 'hard');
    assert.equal((await fetch(`${baseUrl}/admin/questions/${q._id}`, { method: 'DELETE', headers })).status, 200);
  });

  it('Import preview validates CSV without writes, then confirmation imports and is idempotent', async () => {
    const before = (await (await fetch(`${baseUrl}/admin/questions`, { headers: { Authorization: `Bearer ${adminToken}` } })).json()).pagination.total;
    const csvText = [
      'questionText,category,topic,difficulty,questionType,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,company',
      'Phase2 preview question,Quantitative Aptitude,Percentages & Profit Loss,medium,mcq_single,One,Two,,,B,Explanation,2,0.5,SampleCo',
    ].join('\n');
    const preview = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` }, body: JSON.stringify({ csvText }) });
    assert.equal(preview.status, 200);
    const data = (await preview.json()).data;
    assert.equal(data.validRows, 1);
    assert.equal(data.importedRows, 0);
    const afterPreview = (await (await fetch(`${baseUrl}/admin/questions`, { headers: { Authorization: `Bearer ${adminToken}` } })).json()).pagination.total;
    assert.equal(afterPreview, before);
    const confirmation = await fetch(`${baseUrl}/admin/questions/import/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` }, body: JSON.stringify({ batchId: data.batchId }) });
    assert.equal(confirmation.status, 200);
    const report = (await confirmation.json()).data;
    assert.equal(report.importedRows, 1);
    const repeated = await fetch(`${baseUrl}/admin/questions/import/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` }, body: JSON.stringify({ batchId: data.batchId }) });
    assert.equal((await repeated.json()).data.importedRows, 1);
  });

  it('Import handles Excel, invalid fields, duplicates, template download, and missing confirmation batches', async () => {
    const login = { Authorization: `Bearer ${adminToken}` };
    const row = ['Phase2 XLSX question', 'Quantitative Aptitude', 'Percentages & Profit Loss', 'easy', 'mcq_single', 'A', 'B', '', '', 'A', '', '1', '0', 'ExcelCo'];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['questionText','category','topic','difficulty','questionType','optionA','optionB','optionC','optionD','correctAnswer','explanation','marks','negativeMarks','company'], row]), 'Questions');
    const form = new FormData();
    form.append('file', new Blob([XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })]), 'questions.xlsx');
    const excelPreview = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: login, body: form });
    assert.equal(excelPreview.status, 200);
    assert.equal((await excelPreview.json()).data.validRows, 1);

    const invalidCsv = 'questionText,category,topic,difficulty,questionType,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,company\nBad row,missing,topic,extreme,mcq_single,a,,,,Z,,0,-1,\n';
    const invalidPreview = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: { ...login, 'Content-Type': 'application/json' }, body: JSON.stringify({ csvText: invalidCsv }) });
    const invalidReport = (await invalidPreview.json()).data;
    assert.equal(invalidReport.invalidRows, 1);
    assert.ok(invalidReport.errors.some((e) => e.field === 'category'));
    assert.ok(invalidReport.errors.some((e) => e.field === 'marks'));

    const duplicateCsv = 'questionText,category,topic,difficulty,questionType,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,company\nPhase2 preview question,Quantitative Aptitude,Percentages & Profit Loss,easy,mcq_single,A,B,,,A,,1,0,ExcelCo\n';
    const duplicatePreview = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: { ...login, 'Content-Type': 'application/json' }, body: JSON.stringify({ csvText: duplicateCsv }) });
    assert.equal((await duplicatePreview.json()).data.duplicateRows, 1);
    const template = await fetch(`${baseUrl}/admin/questions/import/template.xlsx`, { headers: login });
    assert.equal(template.status, 200);
    assert.match(template.headers.get('content-type'), /spreadsheetml/);
    const templateWb = XLSX.read(Buffer.from(await template.arrayBuffer()), { type: 'buffer' });
    assert.deepEqual(templateWb.SheetNames, ['Questions', 'Instructions']);
    const malformed = new FormData();
    malformed.append('file', new Blob(['not an excel workbook']), 'wrong.xlsx');
    const malformedRes = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: login, body: malformed });
    assert.equal(malformedRes.status, 400);
    const missing = await fetch(`${baseUrl}/admin/questions/import/confirm`, { method: 'POST', headers: { ...login, 'Content-Type': 'application/json' }, body: JSON.stringify({ batchId: 'missing' }) });
    assert.equal(missing.status, 404);
  });

  it('Import confirmation rolls back earlier writes when a later row fails to save', async () => {
    const headers = 'questionText,category,topic,difficulty,questionType,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,company';
    const csvText = [headers,
      'Rollback test row one,Quantitative Aptitude,Percentages & Profit Loss,easy,mcq_single,A,B,,,A,,1,0,RollbackCo',
      'Rollback test row two,Quantitative Aptitude,Percentages & Profit Loss,easy,mcq_single,A,B,,,B,,1,0,RollbackCo',
    ].join('\n');
    const auth = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };
    const before = await Question.countDocuments({ questionText: /^Rollback test row/ });
    const preview = await fetch(`${baseUrl}/admin/questions/import/preview`, { method: 'POST', headers: auth, body: JSON.stringify({ csvText }) });
    const batchId = (await preview.json()).data.batchId;
    const create = Question.create.bind(Question);
    let calls = 0;
    Question.create = async (...args) => {
      calls += 1;
      if (calls === 2) throw new Error('Injected database write failure');
      return create(...args);
    };
    try {
      const failed = await fetch(`${baseUrl}/admin/questions/import/confirm`, { method: 'POST', headers: auth, body: JSON.stringify({ batchId }) });
      assert.equal(failed.status, 400);
      assert.equal(await Question.countDocuments({ questionText: /^Rollback test row/ }), before);
    } finally {
      Question.create = create;
    }
  });

  it('Phase 3 protects answers and scores attempts server-side with ownership and expiry checks', async () => {
    const auth = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };
    const studentAuth = { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' };
    const questions = await Question.find({ status: 'published' }).limit(2);
    assert.equal(questions.length, 2);
    const create = await fetch(`${baseUrl}/admin/mock-tests`, { method: 'POST', headers: auth, body: JSON.stringify({
      title: 'Phase 3 scoring test', durationMinutes: 5, totalQuestions: 2, totalMarks: 2,
      negativeMarkingEnabled: true, questions: questions.map((q) => q._id), isPublished: true,
    }) });
    assert.equal(create.status, 201);
    const test = (await create.json()).data;
    assert.equal(test.isPublished, false, 'new tests must remain drafts');
    assert.equal((await fetch(`${baseUrl}/admin/mock-tests/${test._id}/publish`, { method: 'POST', headers: auth })).status, 200);
    assert.equal((await fetch(`${baseUrl}/admin/mock-tests`, { headers: studentAuth })).status, 403);
    assert.equal((await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: auth })).status, 403);
    const started = await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth });
    assert.equal(started.status, 201);
    const attempt = (await started.json()).data;
    assert.equal(attempt.answers.length, 2);
    for (const answer of attempt.answers) {
      assert.equal(answer.correctAnswer, undefined);
      assert.equal(answer.explanation, undefined);
      assert.equal(answer.options.some((option) => 'isCorrect' in option), false);
    }
    const other = await fetch(`${baseUrl}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Other Student', email: 'phase3-other@example.com', password: 'Password123' }) });
    const otherToken = (await other.json()).data.token;
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}`, { headers: { Authorization: `Bearer ${otherToken}` } })).status, 404);
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: '000000000000000000000000', selectedAnswer: 'A' }) })).status, 400);
    for (const [index, answer] of attempt.answers.entries()) {
      const question = questions.find((q) => String(q._id) === String(answer.question));
      const selectedAnswer = index === 0 ? question.correctAnswer : answer.options.find((option) => option.label !== question.correctAnswer).label;
      const saved = await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: answer.question, selectedAnswer }) });
      assert.equal(saved.status, 200);
    }
    const submitted = await fetch(`${baseUrl}/student/attempts/${attempt.id}/submit`, { method: 'POST', headers: studentAuth });
    assert.equal(submitted.status, 200);
    const result = (await submitted.json()).data;
    assert.equal(result.correctCount, 1);
    assert.equal(result.incorrectCount, 1);
    assert.equal(result.unansweredCount, 0);
    assert.equal(result.score, 0.75);
    assert.equal(result.accuracyPercentage, 50);
    assert.ok(result.answers.some((a) => a.correctAnswer !== undefined && a.explanation !== undefined));
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}/submit`, { method: 'POST', headers: studentAuth })).status, 409);
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: attempt.answers[0].question, selectedAnswer: 'B' }) })).status, 409);
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}`, { headers: studentAuth })).status, 200);
    assert.equal((await fetch(`${baseUrl}/student/attempts`, { headers: studentAuth })).status, 200);

    const timed = (await (await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth })).json()).data;
    const TestAttempt = require('../src/models/TestAttempt');
    await TestAttempt.findByIdAndUpdate(timed.id, { startedAt: new Date(Date.now() - 6 * 60 * 1000) });
    assert.equal((await fetch(`${baseUrl}/student/attempts/${timed.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: timed.answers[0].question, selectedAnswer: 'A' }) })).status, 409);
    assert.equal((await TestAttempt.findById(timed.id)).status, 'timed_out');

    const auto = (await (await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth })).json()).data;
    await TestAttempt.findByIdAndUpdate(auto.id, { startedAt: new Date(Date.now() - 6 * 60 * 1000) });
    const automatic = await fetch(`${baseUrl}/student/attempts/${auto.id}/submit`, { method: 'POST', headers: studentAuth });
    assert.equal(automatic.status, 200);
    assert.equal((await automatic.json()).data.status, 'timed_out');
  });

  it('serializes concurrent answer saves with submission and scores the accepted answer', async () => {
    const auth = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };
    const studentAuth = { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' };
    const question = await Question.findOne({ status: 'published' });
    assert.ok(question);
    const wrongOption = question.options.find((option) => option.label !== question.correctAnswer);
    assert.ok(wrongOption);
    const create = await fetch(`${baseUrl}/admin/mock-tests`, { method: 'POST', headers: auth, body: JSON.stringify({
      title: 'Concurrent save and submit', durationMinutes: 5, totalQuestions: 1, totalMarks: question.marks,
      negativeMarkingEnabled: true, questions: [question._id],
    }) });
    const test = (await create.json()).data;
    assert.equal(create.status, 201);
    assert.equal((await fetch(`${baseUrl}/admin/mock-tests/${test._id}/publish`, { method: 'POST', headers: auth })).status, 200);
    const started = await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth });
    const attempt = (await started.json()).data;
    const accepted = await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: question._id, selectedAnswer: question.correctAnswer }) });
    assert.equal(accepted.status, 200);
    const [saveResponse, submitResponse] = await Promise.all([
      fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: question._id, selectedAnswer: wrongOption.label }) }),
      fetch(`${baseUrl}/student/attempts/${attempt.id}/submit`, { method: 'POST', headers: studentAuth }),
    ]);
    assert.ok([200, 409].includes(saveResponse.status));
    assert.equal(submitResponse.status, 200);
    const result = (await submitResponse.json()).data;
    const expectedAnswer = saveResponse.status === 200 ? wrongOption.label : question.correctAnswer;
    assert.equal(result.answers[0].selectedAnswer, expectedAnswer);
    assert.equal(result.correctCount, expectedAnswer === question.correctAnswer ? 1 : 0);
    assert.equal(result.score, expectedAnswer === question.correctAnswer ? question.marks : -question.negativeMarks);
    assert.equal((await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: question._id, selectedAnswer: question.correctAnswer }) })).status, 409);
  });

  it('allows only one concurrent submission to finalize an attempt', async () => {
    const auth = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };
    const studentAuth = { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' };
    const question = await Question.findOne({ status: 'published' });
    const create = await fetch(`${baseUrl}/admin/mock-tests`, { method: 'POST', headers: auth, body: JSON.stringify({
      title: 'Concurrent duplicate submissions', durationMinutes: 5, totalQuestions: 1, totalMarks: question.marks,
      questions: [question._id],
    }) });
    const test = (await create.json()).data;
    assert.equal(create.status, 201);
    assert.equal((await fetch(`${baseUrl}/admin/mock-tests/${test._id}/publish`, { method: 'POST', headers: auth })).status, 200);
    const started = await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth });
    const attempt = (await started.json()).data;
    const responses = await Promise.all([1, 2].map(() => fetch(`${baseUrl}/student/attempts/${attempt.id}/submit`, { method: 'POST', headers: studentAuth })));
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
    const result = (await responses.find((response) => response.status === 200).json()).data;
    assert.equal(result.status, 'submitted');
    assert.equal(result.unansweredCount, 1);
    assert.equal(result.score, 0);
    const detail = await fetch(`${baseUrl}/student/attempts/${attempt.id}`, { headers: studentAuth });
    assert.equal((await detail.json()).data.score, result.score);
  });

  it('uses the attempt negative-marking snapshot after test configuration changes', async () => {
    const auth = { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' };
    const studentAuth = { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' };
    const question = await Question.findOne({ status: 'published' });
    const wrongOption = question.options.find((option) => option.label !== question.correctAnswer);
    assert.ok(wrongOption);
    const create = await fetch(`${baseUrl}/admin/mock-tests`, { method: 'POST', headers: auth, body: JSON.stringify({
      title: 'Snapshot negative marking', durationMinutes: 5, totalQuestions: 1, totalMarks: question.marks,
      negativeMarkingEnabled: true, questions: [question._id],
    }) });
    const test = (await create.json()).data;
    assert.equal(create.status, 201);
    assert.equal((await fetch(`${baseUrl}/admin/mock-tests/${test._id}/publish`, { method: 'POST', headers: auth })).status, 200);
    const started = await fetch(`${baseUrl}/student/mock-tests/${test._id}/start`, { method: 'POST', headers: studentAuth });
    const attempt = (await started.json()).data;
    const snapshot = await require('../src/models/TestAttempt').findById(attempt.id).select('negativeMarkingEnabled');
    assert.equal(snapshot.negativeMarkingEnabled, true);
    const saved = await fetch(`${baseUrl}/student/attempts/${attempt.id}/answers`, { method: 'PUT', headers: studentAuth, body: JSON.stringify({ questionId: question._id, selectedAnswer: wrongOption.label }) });
    assert.equal(saved.status, 200);
    const edit = await fetch(`${baseUrl}/admin/mock-tests/${test._id}`, { method: 'PUT', headers: auth, body: JSON.stringify({ negativeMarkingEnabled: false }) });
    assert.equal(edit.status, 200);
    const submitted = await fetch(`${baseUrl}/student/attempts/${attempt.id}/submit`, { method: 'POST', headers: studentAuth });
    assert.equal(submitted.status, 200);
    const result = (await submitted.json()).data;
    assert.equal(result.score, -question.negativeMarks);
    assert.equal(result.answers[0].marksAwarded, -question.negativeMarks);
  });

  it('lists and starts published legacy tests without isArchived while blocking archived tests', async () => {
    const studentAuth = { Authorization: `Bearer ${studentToken}` };
    const Question = require('../src/models/Question');
    const MockTest = require('../src/models/MockTest');
    const question = await Question.findOne({ status: 'published' });
    const legacy = await MockTest.collection.insertOne({
      title: 'Legacy published mock test', slug: `legacy-${Date.now()}`, description: '', difficulty: 'mixed',
      durationMinutes: 5, totalQuestions: 1, totalMarks: 1, negativeMarkingEnabled: true,
      questions: [question._id], isPublished: true, isFeatured: false, companyTags: [], createdAt: new Date(), updatedAt: new Date(),
    });
    const archived = await MockTest.collection.insertOne({
      title: 'Explicitly archived mock test', slug: `archived-${Date.now()}`, description: '', difficulty: 'mixed',
      durationMinutes: 5, totalQuestions: 1, totalMarks: 1, negativeMarkingEnabled: true,
      questions: [question._id], isPublished: true, isArchived: true, isFeatured: false, companyTags: [], createdAt: new Date(), updatedAt: new Date(),
    });
    const catalog = await fetch(`${baseUrl}/mock-tests`);
    const tests = (await catalog.json()).data;
    assert.ok(tests.some((test) => String(test._id) === String(legacy.insertedId)));
    assert.ok(!tests.some((test) => String(test._id) === String(archived.insertedId)));
    const start = await fetch(`${baseUrl}/student/mock-tests/${legacy.insertedId}/start`, { method: 'POST', headers: studentAuth });
    assert.equal(start.status, 201);
    assert.equal((await fetch(`${baseUrl}/student/mock-tests/${archived.insertedId}/start`, { method: 'POST', headers: studentAuth })).status, 404);
  });

  it('CSV parser handles quoted commas correctly', () => {
    const { rows } = parseCSV('a,b\n"hello, world",123');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].a, 'hello, world');
    assert.equal(rows[0].b, '123');
  });
});
