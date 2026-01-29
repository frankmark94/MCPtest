/**
 * Pega MCP Server
 * Model Context Protocol server for Pega GenAI agents
 *
 * @version 1.0.0
 */

import 'dotenv/config';
import express from 'express';
import { v4 as uuidv4 } from 'uuid';

import logger, { createRequestLogger } from './utils/logger.js';
import { createErrorResponse, ErrorCodes } from './utils/errors.js';
import { createAuthMiddleware, conditionalAuth } from './middleware/auth.js';
import { createCorsMiddleware } from './middleware/cors.js';
import { handleMcpRequest, getServerInfo } from './handlers/mcp.js';

// Configuration
const PORT = process.env.PORT || 3000;
const AUTH_USERNAME = process.env.AUTH_USERNAME;
const AUTH_PASSWORD = process.env.AUTH_PASSWORD;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Create Express app
const app = express();

// Trust proxy (for Render and other PaaS)
app.set('trust proxy', 1);

// Request ID and logger middleware
app.use((req, res, next) => {
  // Generate or use provided correlation ID
  const correlationId = req.headers['x-correlation-id'] || uuidv4();
  req.correlationId = correlationId;
  req.logger = createRequestLogger(correlationId);

  // Add correlation ID to response headers
  res.setHeader('X-Correlation-ID', correlationId);

  next();
});

// CORS middleware
app.use(createCorsMiddleware({
  origins: process.env.CORS_ORIGINS
}));

// JSON body parser with error handling
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    // Store raw body for potential signature verification
    req.rawBody = buf;
  }
}));

// Handle JSON parse errors
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    req.logger.warn('JSON parse error', { error: err.message });
    return res.status(400).json(
      createErrorResponse(null, ErrorCodes.PARSE_ERROR, 'Invalid JSON in request body')
    );
  }
  next(err);
});

// Authentication middleware (skip for health check)
const authMiddleware = createAuthMiddleware({
  username: AUTH_USERNAME,
  password: AUTH_PASSWORD,
  enabled: !!(AUTH_USERNAME && AUTH_PASSWORD)
});

app.use(conditionalAuth(authMiddleware, ['/health', '/']));

// =============================================================================
// Routes
// =============================================================================

/**
 * Health check endpoint
 * Used by Render for monitoring
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: getServerInfo().version,
    uptime: process.uptime()
  });
});

/**
 * Server info endpoint
 * Returns server capabilities and available methods
 */
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Pega MCP Server',
    description: 'Model Context Protocol server for Pega GenAI agents',
    ...getServerInfo(),
    endpoints: {
      mcp: '/mcp',
      health: '/health'
    }
  });
});

/**
 * MCP endpoint
 * Main JSON-RPC 2.0 handler for MCP protocol
 */
app.post('/mcp', async (req, res) => {
  const reqLogger = req.logger;

  try {
    // Validate content type
    const contentType = req.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      reqLogger.warn('Invalid content type', { contentType });
      return res.status(415).json(
        createErrorResponse(null, ErrorCodes.INVALID_REQUEST, 'Content-Type must be application/json')
      );
    }

    // Validate request body exists
    if (!req.body || (typeof req.body === 'object' && Object.keys(req.body).length === 0 && !Array.isArray(req.body))) {
      reqLogger.warn('Empty request body');
      return res.status(400).json(
        createErrorResponse(null, ErrorCodes.INVALID_REQUEST, 'Request body is required')
      );
    }

    // Process MCP request
    const response = await handleMcpRequest(req.body, reqLogger);

    // If response is null (all notifications), return 204 No Content
    if (response === null) {
      return res.status(204).end();
    }

    // Return JSON-RPC response
    res.status(200).json(response);

  } catch (error) {
    reqLogger.error('Unhandled error in MCP endpoint', {
      error: error.message,
      stack: error.stack
    });

    res.status(500).json(
      createErrorResponse(
        null,
        ErrorCodes.INTERNAL_ERROR,
        'Internal server error',
        NODE_ENV === 'development' ? { message: error.message } : undefined
      )
    );
  }
});

/**
 * 404 handler
 */
app.use((req, res) => {
  req.logger.warn('Route not found', { path: req.path, method: req.method });
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    availableEndpoints: ['/mcp', '/health', '/']
  });
});

/**
 * Global error handler
 */
app.use((err, req, res, next) => {
  const reqLogger = req.logger || logger;
  reqLogger.error('Unhandled error', {
    error: err.message,
    stack: err.stack
  });

  res.status(500).json(
    createErrorResponse(
      null,
      ErrorCodes.INTERNAL_ERROR,
      'Internal server error'
    )
  );
});

// =============================================================================
// Server Startup
// =============================================================================

const server = app.listen(PORT, () => {
  logger.info('Server started', {
    port: PORT,
    environment: NODE_ENV,
    authEnabled: !!(AUTH_USERNAME && AUTH_PASSWORD),
    version: getServerInfo().version
  });

  // Log available endpoints
  logger.info('Available endpoints', {
    mcp: `POST http://localhost:${PORT}/mcp`,
    health: `GET http://localhost:${PORT}/health`,
    info: `GET http://localhost:${PORT}/`
  });
});

// =============================================================================
// Graceful Shutdown
// =============================================================================

const gracefulShutdown = (signal) => {
  logger.info(`${signal} received, starting graceful shutdown`);

  server.close((err) => {
    if (err) {
      logger.error('Error during shutdown', { error: err.message });
      process.exit(1);
    }

    logger.info('Server closed successfully');
    process.exit(0);
  });

  // Force shutdown after 30 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 30000);
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    error: err.message,
    stack: err.stack
  });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', {
    reason: reason instanceof Error ? reason.message : reason
  });
});

export default app;
