const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const config = require('./config/env');
const { connectDB, db } = require('./config/db');
const { getProviderStatus } = require('./services/llmService');

const authRoutes = require('./routes/auth');
const applicationRoutes = require('./routes/applications');
const aiRoutes = require('./routes/ai');
const departmentRoutes = require('./routes/departments');
const replyRoutes = require('./routes/replies');
const adminRoutes = require('./routes/admin');

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin === config.clientOrigin ||
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Basic rate limiting for API safety
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment and try again.' },
  });
  app.use('/api', apiLimiter);

  // Health endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'SMART RTI API',
      databaseMode: db.getMode(),
      llm: getProviderStatus(),
      maxUploadSizeMb: config.maxUploadSizeMb,
      timestamp: new Date().toISOString(),
    });
  });

  // REST API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/replies', replyRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve built React frontend in production if available
  const clientDist = path.resolve(__dirname, '../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'API route not found.' });
      }
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  } else {
    app.use('/api/*', (req, res) => {
      res.status(404).json({ error: 'API route not found.' });
    });
  }

  // Global error handler
  app.use((err, req, res, next) => {
    console.error('[Server] Unhandled error:', err);
    if (res.headersSent) return next(err);
    return res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}

async function startServer() {
  await connectDB();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[SMART RTI] Server listening on http://localhost:${config.port}`);
    console.log(`[SMART RTI] LLM Provider: ${getProviderStatus().activeProvider} (${getProviderStatus().model})`);
  });
  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[SMART RTI] Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
