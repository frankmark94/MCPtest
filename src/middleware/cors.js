/**
 * CORS Middleware Configuration
 * Configures Cross-Origin Resource Sharing for Pega Cloud origins
 */

/**
 * Parse CORS origins from environment variable
 * @param {string} originsEnv - Comma-separated origins string
 * @returns {string[]} Array of allowed origins
 */
const parseOrigins = (originsEnv) => {
  if (!originsEnv) {
    return [];
  }
  return originsEnv.split(',').map(origin => origin.trim()).filter(Boolean);
};

/**
 * Check if origin matches allowed patterns (supports wildcards)
 * @param {string} origin - Request origin
 * @param {string[]} allowedOrigins - Array of allowed origin patterns
 * @returns {boolean} True if origin is allowed
 */
const isOriginAllowed = (origin, allowedOrigins) => {
  if (!origin) return false;

  for (const allowed of allowedOrigins) {
    // Exact match
    if (allowed === origin) {
      return true;
    }

    // Wildcard subdomain match (e.g., https://*.pega.com)
    if (allowed.includes('*')) {
      const pattern = allowed
        .replace(/\./g, '\\.')
        .replace(/\*/g, '[a-zA-Z0-9-]+');
      const regex = new RegExp(`^${pattern}$`);
      if (regex.test(origin)) {
        return true;
      }
    }
  }

  return false;
};

/**
 * Create CORS middleware
 * @param {object} options - CORS configuration options
 * @returns {Function} Express middleware function
 */
export const createCorsMiddleware = (options = {}) => {
  const {
    origins = process.env.CORS_ORIGINS || '',
    credentials = true,
    maxAge = 86400 // 24 hours
  } = options;

  const allowedOrigins = parseOrigins(origins);

  return (req, res, next) => {
    const origin = req.headers.origin;

    // Check if origin is allowed
    if (origin && (allowedOrigins.length === 0 || isOriginAllowed(origin, allowedOrigins))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    } else if (allowedOrigins.length === 0) {
      // If no origins configured, allow all (development mode)
      res.setHeader('Access-Control-Allow-Origin', '*');
    }

    // Set other CORS headers
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Correlation-ID');
    res.setHeader('Access-Control-Max-Age', maxAge.toString());

    if (credentials && origin) {
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    // Handle preflight requests
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    next();
  };
};
