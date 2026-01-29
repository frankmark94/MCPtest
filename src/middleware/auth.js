/**
 * Authentication Middleware
 * Validates Bearer tokens from Pega requests
 */

import { logAuthAttempt } from '../utils/logger.js';

/**
 * Extract Bearer token from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} Token or null if not found
 */
const extractBearerToken = (authHeader) => {
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return null;
  }

  return parts[1];
};

/**
 * Timing-safe string comparison to prevent timing attacks
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} True if strings are equal
 */
const timingSafeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }

  // Ensure same length comparison to prevent length-based timing attacks
  const aLen = Buffer.byteLength(a);
  const bLen = Buffer.byteLength(b);

  // Always compare full length to maintain constant time
  const aBuf = Buffer.alloc(Math.max(aLen, bLen));
  const bBuf = Buffer.alloc(Math.max(aLen, bLen));

  Buffer.from(a).copy(aBuf);
  Buffer.from(b).copy(bBuf);

  let result = aLen === bLen ? 0 : 1;
  for (let i = 0; i < aBuf.length; i++) {
    result |= aBuf[i] ^ bBuf[i];
  }

  return result === 0;
};

/**
 * Authentication middleware factory
 * @param {object} options - Configuration options
 * @param {string} options.token - Expected authentication token
 * @param {boolean} options.enabled - Whether authentication is enabled
 * @returns {Function} Express middleware function
 */
export const createAuthMiddleware = (options = {}) => {
  const { token, enabled = true } = options;

  return (req, res, next) => {
    const reqLogger = req.logger;

    // Skip authentication if disabled (e.g., for local development)
    if (!enabled) {
      logAuthAttempt(reqLogger, true, 'Authentication disabled');
      return next();
    }

    // Check if token is configured
    if (!token) {
      reqLogger.error('AUTH_TOKEN environment variable not configured');
      logAuthAttempt(reqLogger, false, 'Server misconfiguration - no token configured');
      return res.status(500).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32603,
          message: 'Server configuration error'
        }
      });
    }

    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    const providedToken = extractBearerToken(authHeader);

    if (!providedToken) {
      logAuthAttempt(reqLogger, false, 'Missing or malformed Authorization header');
      return res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32002,
          message: 'Authentication required: Missing or malformed Authorization header'
        }
      });
    }

    // Validate token using timing-safe comparison
    if (!timingSafeEqual(providedToken, token)) {
      logAuthAttempt(reqLogger, false, 'Invalid token');
      return res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32002,
          message: 'Authentication failed: Invalid token'
        }
      });
    }

    logAuthAttempt(reqLogger, true);
    next();
  };
};

/**
 * Skip authentication for specific paths (e.g., health check)
 * @param {string[]} paths - Paths to skip authentication
 * @returns {Function} Middleware that conditionally applies auth
 */
export const conditionalAuth = (authMiddleware, skipPaths = []) => {
  return (req, res, next) => {
    if (skipPaths.includes(req.path)) {
      return next();
    }
    return authMiddleware(req, res, next);
  };
};
