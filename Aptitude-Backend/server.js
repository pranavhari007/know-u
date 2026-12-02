const app = require('./src/app');
const env = require('./src/config/env');
const { connectDB } = require('./src/config/db');
const { seedIfEmpty } = require('./src/seed/seedData');

async function startServer() {
  try {
    await connectDB();
    console.log('MongoDB connected successfully');

    if (env.useInMemoryDb || env.nodeEnv === 'development') {
      await seedIfEmpty();
    }

    app.listen(env.port, () => {
      console.log(`Aptitude Backend running on http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
