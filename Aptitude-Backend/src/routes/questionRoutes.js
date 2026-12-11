const express = require('express');
const questionController = require('../controllers/questionController');

const router = express.Router();

// Public question preview endpoint: never exposes correctAnswer or explanation
router.get('/', questionController.getPublicQuestions);
router.get('/:id', questionController.getQuestion);

module.exports = router;
