const AppError = require('../utils/AppError');

/**
 * Lightweight declarative request validator middleware.
 * Checks required fields and custom predicate rules on req.body.
 */
function validateBody(rules) {
  return (req, _res, next) => {
    const errors = [];
    const body = req.body || {};

    for (const rule of rules) {
      const val = body[rule.field];
      const missing = val === undefined || val === null || (typeof val === 'string' && val.trim() === '');

      if (rule.required && missing) {
        errors.push(`${rule.label || rule.field} is required`);
        continue;
      }

      if (!missing && rule.validate && !rule.validate(val, body)) {
        errors.push(rule.message || `Invalid ${rule.label || rule.field}`);
      }
    }

    if (errors.length > 0) {
      return next(new AppError('Invalid request payload', 400, errors));
    }

    return next();
  };
}

module.exports = { validateBody };
