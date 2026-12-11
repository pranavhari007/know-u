const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');
const { isValidEmail } = require('../utils/validators');

const router = express.Router();

router.post(
  '/register',
  validateBody([
    { field: 'name', label: 'Name', required: true, validate: (v) => String(v).trim().length >= 2, message: 'Name must be at least 2 characters' },
    { field: 'email', label: 'Email', required: true, validate: isValidEmail, message: 'Please provide a valid email address' },
    { field: 'password', label: 'Password', required: true, validate: (v) => String(v).length >= 6, message: 'Password must be at least 6 characters' },
    { field: 'confirmPassword', label: 'Password confirmation', required: true, validate: (v, body) => v === body.password, message: 'Passwords do not match' },
  ]),
  authController.register
);

router.post(
  '/login',
  validateBody([
    { field: 'email', label: 'Email', required: true, validate: isValidEmail, message: 'Please provide a valid email address' },
    { field: 'password', label: 'Password', required: true },
  ]),
  authController.login
);

router.get('/me', protect, authController.getMe);

module.exports = router;
