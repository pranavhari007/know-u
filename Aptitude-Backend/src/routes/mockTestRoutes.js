const express = require('express');
const mockTestController = require('../controllers/mockTestController');

const router = express.Router();

router.get('/', mockTestController.listPublicMockTests);

module.exports = router;
