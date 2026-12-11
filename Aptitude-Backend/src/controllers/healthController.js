const mongoose = require('mongoose');

function getHealth(_req, res) {
  const readyState = mongoose.connection.readyState;
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    success: true,
    service: 'aptitude-backend',
    status: 'ok',
    database: dbStates[readyState] || 'unknown',
    timestamp: new Date().toISOString(),
  });
}

module.exports = { getHealth };
