const express = require('express');
const topicController = require('../controllers/topicController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { isValidObjectId } = require('../utils/validators');

const router = express.Router();

router.get('/', topicController.listTopics);

router.post(
  '/',
  protect,
  authorize('admin'),
  validateBody([
    { field: 'name', label: 'Topic name', required: true },
    { field: 'category', label: 'Category', required: true, validate: isValidObjectId, message: 'Valid category ID is required' },
  ]),
  topicController.createTopic
);

router.put('/:id', protect, authorize('admin'), topicController.updateTopic);
router.delete('/:id', protect, authorize('admin'), topicController.deleteTopic);

module.exports = router;
