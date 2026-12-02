const express = require('express');
const studentController = require('../controllers/studentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(protect, authorize('student', 'admin'));

router.get('/analytics', studentController.getStudentAnalytics);
router.put('/profile', studentController.updateProfile);

module.exports = router;
