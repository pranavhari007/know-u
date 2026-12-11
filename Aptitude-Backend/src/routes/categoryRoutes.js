const express = require('express');
const categoryController = require('../controllers/categoryController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', categoryController.listCategories);

router.post(
  '/',
  protect,
  authorize('admin'),
  validateBody([
    { field: 'name', label: 'Category name', required: true },
    { field: 'description', label: 'Description', required: true },
  ]),
  categoryController.createCategory
);

router.put('/:id', protect, authorize('admin'), categoryController.updateCategory);
router.delete('/:id', protect, authorize('admin'), categoryController.deleteCategory);

module.exports = router;
