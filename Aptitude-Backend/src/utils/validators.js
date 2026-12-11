const mongoose = require('mongoose');

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sanitizeString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

module.exports = {
  isValidEmail,
  isValidObjectId,
  slugify,
  sanitizeString,
};
