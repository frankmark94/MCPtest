/**
 * Authentication Middleware
 * Supports Basic Authentication for Pega requests
 */

import { logAuthAttempt } from '../utils/logger.js';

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

  const aLen = Buffer.byteLength(a);
  const bLen = Buffer.byteLength(b);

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
 * Extract and decode Basic Auth credentials from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {object|null} {username, password} or null if invalid
 */
const extractBasicCredentials = (authHeader) => {
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'basic') {
    return null;
  }

  try {
    const decoded = Buffer.from(parts[1], 'base64').toString('utf-8');
    const colonIndex = decoded.indexOf(':');

    if (colonIndex === -1) {
      return null;
    }

    return {
      username: decoded.substring(0, colonIndex),
      password: decoded.substring(colonIndex + 1)
    };
  } catch (e) {
    return null;
  }
};

/**
 * Authentication middleware factory for Basic Auth
 * @param {object} options - Configuration options
 * @param {string} options.username - Expected username
 * @param {string} options.password - Expected password
 * @param {boolean} options.enabled - Whether authentication is enabled
 * @returns {Function} Express middleware function
 */
export const createAuthMiddleware = (options = {}) => {
  const { username, password, enabled = true } = options;

  return (req, res, next) => {
    const reqLogger = req.logger;

    // Skip authentication if disabled (e.g., for local development)
    if (!enabled) {
      logAuthAttempt(reqLogger, true, 'Authentication disabled');
      return next();
    }

    // Check if credentials are configured
    if (!username || !password) {
      reqLogger.error('AUTH_USERNAME or AUTH_PASSWORD environment variables not configured');
      logAuthAttempt(reqLogger, false, 'Server misconfiguration - credentials not configured');
      return res.status(500).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32603,
          message: 'Server configuration error'
        }
      });
    }

    // Extract credentials from Authorization header
    const authHeader = req.headers.authorization;
    const credentials = extractBasicCredentials(authHeader);

    if (!credentials) {
      logAuthAttempt(reqLogger, false, 'Missing or malformed Authorization header');
      res.setHeader('WWW-Authenticate', 'Basic realm="Pega MCP Server"');
      return res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32002,
          message: 'Authentication required: Missing or malformed Basic Authorization header'
        }
      });
    }

    // Validate credentials using timing-safe comparison
    const usernameValid = timingSafeEqual(credentials.username, username);
    const passwordValid = timingSafeEqual(credentials.password, password);

    if (!usernameValid || !passwordValid) {
      logAuthAttempt(reqLogger, false, 'Invalid credentials');
      return res.status(401).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32002,
          message: 'Authentication failed: Invalid credentials'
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
