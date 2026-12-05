const express = require('express');
const multer = require('multer');
const adminController = require('../controllers/adminController');
const questionController = require('../controllers/questionController');
const mockTestController = require('../controllers/mockTestController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { isValidObjectId } = require('../utils/validators');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/overview', adminController.getOverview);
router.get('/students', adminController.listStudents);
router.patch('/students/:id/toggle-status', adminController.toggleStudentStatus);

router.get('/questions', questionController.getAdminQuestions);
router.get('/questions/import/template.xlsx', questionController.downloadTemplate);
router.get('/questions/import/:batchId/errors.csv', questionController.downloadErrors);
router.post('/questions/import/preview', upload.single('file'), questionController.previewImport);
router.post('/questions/import/confirm', questionController.confirmImport);
router.get('/questions/:id', questionController.getAdminQuestion);
router.post(
  '/questions',
  validateBody([
    { field: 'questionText', label: 'Question text', required: true },
    { field: 'category', label: 'Category', required: true, validate: isValidObjectId },
    { field: 'topic', label: 'Topic', required: true, validate: isValidObjectId },
    { field: 'correctAnswer', label: 'Correct answer', required: true },
  ]),
  questionController.createQuestion
);
router.put('/questions/:id', questionController.updateQuestion);
router.delete('/questions/:id', questionController.deleteQuestion);
router.post('/questions/import', upload.single('file'), questionController.importQuestions);

router.get('/mock-tests', mockTestController.listAdminMockTests);
router.post('/mock-tests/:id/publish', mockTestController.publishMockTest);
router.post('/mock-tests/:id/archive', mockTestController.archiveMockTest);
router.post(
  '/mock-tests',
  validateBody([
    { field: 'title', label: 'Title', required: true },
    { field: 'durationMinutes', label: 'Duration', required: true, validate: (v) => Number(v) >= 5 },
    { field: 'totalQuestions', label: 'Total questions', required: true, validate: (v) => Number(v) >= 1 },
    { field: 'totalMarks', label: 'Total marks', required: true, validate: (v) => Number(v) >= 1 },
  ]),
  mockTestController.createMockTest
);
router.put('/mock-tests/:id', mockTestController.updateMockTest);
router.delete('/mock-tests/:id', mockTestController.deleteMockTest);

module.exports = router;
