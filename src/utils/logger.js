/**
 * Winston Logger Configuration
 * Provides structured JSON logging for Render log aggregation
 */

import winston from 'winston';

const { combine, timestamp, json, printf, colorize } = winston.format;

/**
 * Custom format for development (human-readable)
 */
const devFormat = printf(({ level, message, timestamp, correlationId, ...meta }) => {
  const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
  const corrId = correlationId ? `[${correlationId}]` : '';
  return `${timestamp} ${level} ${corrId} ${message} ${metaStr}`;
});

/**
 * Create logger instance based on environment
 */
const createLogger = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const logLevel = process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug');

  const logger = winston.createLogger({
    level: logLevel,
    defaultMeta: { service: 'pega-mcp-server' },
    transports: [
      new winston.transports.Console({
        format: isProduction
          ? combine(timestamp(), json())
          : combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), colorize(), devFormat)
      })
    ]
  });

  return logger;
};

const logger = createLogger();

/**
 * Create a child logger with correlation ID for request tracing
 * @param {string} correlationId - Unique request identifier
 * @returns {winston.Logger} Child logger with correlation ID
 */
export const createRequestLogger = (correlationId) => {
  return logger.child({ correlationId });
};

/**
 * Log MCP request (sanitized - no sensitive data)
 * @param {object} reqLogger - Request logger instance
 * @param {string} method - JSON-RPC method name
 * @param {object} params - Request parameters (will be sanitized)
 */
export const logMcpRequest = (reqLogger, method, params) => {
  // Sanitize params - only log structure, not values for sensitive fields
  const sanitizedParams = params ? {
    ...params,
    // Redact potential sensitive fields
    ...(params.arguments && {
      arguments: Object.keys(params.arguments).reduce((acc, key) => {
        acc[key] = typeof params.arguments[key];
        return acc;
      }, {})
    })
  } : undefined;

  reqLogger.info('MCP request received', {
    method,
    paramsKeys: params ? Object.keys(params) : [],
    params: sanitizedParams
  });
};

/**
 * Log MCP response (sanitized)
 * @param {object} reqLogger - Request logger instance
 * @param {string} method - JSON-RPC method name
 * @param {boolean} isError - Whether response is an error
 * @param {number} durationMs - Request duration in milliseconds
 */
export const logMcpResponse = (reqLogger, method, isError, durationMs) => {
  reqLogger.info('MCP response sent', {
    method,
    status: isError ? 'error' : 'success',
    durationMs
  });
};

/**
 * Log tool invocation
 * @param {object} reqLogger - Request logger instance
 * @param {string} toolName - Name of the tool being invoked
 * @param {number} durationMs - Execution duration in milliseconds
 * @param {boolean} success - Whether tool execution succeeded
 */
export const logToolInvocation = (reqLogger, toolName, durationMs, success) => {
  reqLogger.info('Tool invocation completed', {
    tool: toolName,
    durationMs,
    success
  });
};

/**
 * Log authentication attempt (never log tokens)
 * @param {object} reqLogger - Request logger instance
 * @param {boolean} success - Whether authentication succeeded
 * @param {string} reason - Failure reason (if applicable)
 */
export const logAuthAttempt = (reqLogger, success, reason = null) => {
  if (success) {
    reqLogger.debug('Authentication successful');
  } else {
    reqLogger.warn('Authentication failed', { reason });
  }
};

export default logger;
