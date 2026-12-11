const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const env = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv,
  mongoUri: process.env.MONGO_URI || (isProduction ? '' : 'mongodb://127.0.0.1:27017/aptitude_platform'),
  jwtSecret: process.env.JWT_SECRET || 'dev_only_insecure_secret_change_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  databaseName: 'aptitude_platform',
};

if (isProduction) {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be set to the MongoDB Atlas connection string in production.');
  }
  if (/mongodb(?:\+srv)?:\/\/(?:[^/]*@)?(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(process.env.MONGO_URI)) {
    throw new Error('Production MONGO_URI must not point to a local MongoDB server.');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
  if (!process.env.CLIENT_ORIGIN) {
    throw new Error('CLIENT_ORIGIN must be set to the deployed frontend origin in production.');
  }
}

module.exports = env;
