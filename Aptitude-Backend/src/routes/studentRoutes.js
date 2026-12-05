const express = require('express');
const studentController = require('../controllers/studentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect, authorize('student', 'admin'));

router.get('/analytics', studentController.getStudentAnalytics);
router.put('/profile', studentController.updateProfile);
const mockTestController = require('../controllers/mockTestController');
router.get('/attempts', authorize('student'), mockTestController.listAttempts);
router.get('/attempts/:id', authorize('student'), mockTestController.getAttempt);
router.put('/attempts/:id/answers', authorize('student'), mockTestController.saveAnswer);
router.post('/attempts/:id/submit', authorize('student'), mockTestController.submitAttempt);
router.post('/mock-tests/:id/start', authorize('student'), mockTestController.startAttempt);

module.exports = router;
