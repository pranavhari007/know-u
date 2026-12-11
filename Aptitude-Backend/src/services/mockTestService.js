const mongoose = require('mongoose');
const MockTest = require('../models/MockTest');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const AppError = require('../utils/AppError');

const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

function publicAttempt(attempt, review = false) {
  const data = attempt.toObject ? attempt.toObject() : attempt;
  return {
    id: data._id,
    mockTest: data.mockTest,
    status: data.status,
    startedAt: data.startedAt,
    submittedAt: data.submittedAt,
    expiresAt: new Date(new Date(data.startedAt).getTime() + data.durationMinutes * 60000),
    totalTimeSeconds: data.totalTimeSeconds,
    ...(data.status !== 'in_progress' ? {
      score: data.score, maxScore: data.maxScore,
      percentage: data.maxScore ? Math.round((data.score / data.maxScore) * 10000) / 100 : 0,
      accuracyPercentage: data.accuracyPercentage,
      correctCount: data.correctCount, incorrectCount: data.incorrectCount,
      unansweredCount: data.unansweredCount,
    } : {}),
    answers: data.answers.map((a) => ({
      question: a.question, questionText: a.questionText, questionType: a.questionType,
      options: (a.options || []).map(({ label, text }) => ({ label, text })),
      selectedAnswer: a.selectedAnswer, timeSpentSeconds: a.timeSpentSeconds,
      markedForReview: a.markedForReview,
      ...(review && data.status !== 'in_progress' ? {
        correctAnswer: a.correctAnswer, explanation: a.explanation,
        isCorrect: a.isCorrect, marksAwarded: a.marksAwarded,
      } : {}),
    })),
  };
}

async function startAttempt(testId, studentId) {
  const test = await MockTest.findOne({ _id: testId, isPublished: true, isArchived: false });
  if (!test) throw new AppError('Published mock test not found.', 404);
  const active = await TestAttempt.findOne({ student: studentId, mockTest: testId, status: 'in_progress' });
  if (active) return active;

  let questions;
  if (test.questions?.length) {
    questions = await Question.find({ _id: { $in: test.questions }, status: 'published' });
    const order = new Map(test.questions.map((id, i) => [String(id), i]));
    questions.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
  } else {
    const criteria = test.selectionCriteria || {};
    const query = { status: 'published' };
    const categories = criteria.categories?.length ? criteria.categories : (test.category ? [test.category] : []);
    if (categories.length) query.category = { $in: categories };
    if (criteria.topics?.length) query.topic = { $in: criteria.topics };
    const difficulties = criteria.difficulties?.length ? criteria.difficulties : (test.difficulty !== 'mixed' ? [test.difficulty] : []);
    if (difficulties.length) query.difficulty = { $in: difficulties };
    questions = await Question.find(query);
    if (criteria.shuffleQuestions !== false) questions = shuffle(questions);
    questions = questions.slice(0, test.totalQuestions);
  }
  if (questions.length < test.totalQuestions) throw new AppError('Not enough published questions match this test configuration.', 409);

  const criteria = test.selectionCriteria || {};
  const answers = questions.slice(0, test.totalQuestions).map((q) => {
    let options = (q.options || []).map((o) => ({ label: o.label, text: o.text }));
    if (criteria.shuffleOptions) options = shuffle(options);
    return {
      question: q._id, questionText: q.questionText, questionType: q.questionType,
      options, correctAnswer: q.correctAnswer, explanation: q.explanation,
      marks: q.marks, negativeMarks: q.negativeMarks, topic: q.topic, category: q.category,
      selectedAnswer: null,
    };
  });
  const maxScore = test.totalMarks;
  try {
    return await TestAttempt.create({ student: studentId, mockTest: test._id, status: 'in_progress', maxScore, durationMinutes: test.durationMinutes, answers });
  } catch (error) {
    if (error.code === 11000) {
      const concurrent = await TestAttempt.findOne({ student: studentId, mockTest: testId, status: 'in_progress' });
      if (concurrent) return concurrent;
    }
    throw error;
  }
}

async function getOwnedAttempt(id, studentId) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new AppError('Invalid attempt identifier.', 400);
  const attempt = await TestAttempt.findOne({ _id: id, student: studentId });
  if (!attempt) throw new AppError('Test attempt not found.', 404);
  return attempt;
}

async function saveAnswer(id, studentId, payload) {
  const attempt = await getOwnedAttempt(id, studentId);
  if (attempt.status !== 'in_progress') throw new AppError('Submitted attempts cannot be changed.', 409);
  if (Date.now() >= attempt.startedAt.getTime() + attempt.durationMinutes * 60000) {
    await submitAttempt(attempt, true);
    throw new AppError('Test time has expired; the attempt was submitted automatically.', 409);
  }
  const answer = attempt.answers.find((a) => String(a.question) === String(payload.questionId));
  if (!answer) throw new AppError('Question does not belong to this attempt.', 400);
  if (payload.selectedAnswer !== null && payload.selectedAnswer !== undefined) {
    const labels = new Set(answer.options.map((o) => o.label));
    const selected = Array.isArray(payload.selectedAnswer) ? payload.selectedAnswer : [payload.selectedAnswer];
    if (selected.some((label) => !labels.has(String(label).toUpperCase()))) throw new AppError('Selected option is not valid for this question.', 400);
    answer.selectedAnswer = answer.questionType === 'mcq_multiple' ? [...new Set(selected.map((v) => String(v).toUpperCase()))] : String(selected[0]).toUpperCase();
  } else answer.selectedAnswer = null;
  if (payload.timeSpentSeconds !== undefined) answer.timeSpentSeconds = Math.max(0, Math.min(Number(payload.timeSpentSeconds) || 0, attempt.durationMinutes * 60));
  if (payload.markedForReview !== undefined) answer.markedForReview = Boolean(payload.markedForReview);
  await attempt.save();
  return attempt;
}

async function submitAttempt(attempt, timedOut = false) {
  const test = await MockTest.findById(attempt.mockTest);
  let correctCount = 0; let incorrectCount = 0; let unansweredCount = 0; let score = 0;
  const answers = attempt.answers.map((a) => {
    const selected = a.selectedAnswer;
    if (selected === null || selected === undefined || (Array.isArray(selected) && !selected.length)) {
      unansweredCount += 1; return { ...a.toObject(), isCorrect: false, marksAwarded: 0 };
    }
    const expected = Array.isArray(a.correctAnswer) ? [...a.correctAnswer].map(String).sort() : String(a.correctAnswer).toUpperCase();
    const actual = Array.isArray(selected) ? [...selected].map(String).sort() : String(selected).toUpperCase();
    const isCorrect = Array.isArray(expected) ? Array.isArray(actual) && JSON.stringify(expected) === JSON.stringify(actual) : !Array.isArray(actual) && expected === actual;
    const marksAwarded = isCorrect ? a.marks : -(test?.negativeMarkingEnabled ? a.negativeMarks : 0);
    if (isCorrect) correctCount += 1; else incorrectCount += 1;
    score += marksAwarded;
    return { ...a.toObject(), isCorrect, marksAwarded };
  });
  const submittedAt = new Date();
  const elapsed = Math.max(0, Math.floor((submittedAt - attempt.startedAt) / 1000));
  const accuracyPercentage = correctCount + incorrectCount ? Math.round((correctCount / (correctCount + incorrectCount)) * 10000) / 100 : 0;
  const updated = await TestAttempt.findOneAndUpdate(
    { _id: attempt._id, student: attempt.student, status: 'in_progress' },
    { $set: { answers, score: Math.round(score * 100) / 100, maxScore: attempt.maxScore, correctCount, incorrectCount, unansweredCount, accuracyPercentage, submittedAt, totalTimeSeconds: Math.min(elapsed, attempt.durationMinutes * 60), status: timedOut ? 'timed_out' : 'submitted' } },
    { new: true }
  );
  if (!updated) throw new AppError('Attempt has already been submitted.', 409);
  return updated;
}

async function submitById(id, studentId) {
  const attempt = await getOwnedAttempt(id, studentId);
  if (attempt.status !== 'in_progress') throw new AppError('Attempt has already been submitted.', 409);
  const timedOut = Date.now() >= attempt.startedAt.getTime() + attempt.durationMinutes * 60000;
  return submitAttempt(attempt, timedOut);
}

module.exports = { publicAttempt, startAttempt, getOwnedAttempt, saveAnswer, submitById };
