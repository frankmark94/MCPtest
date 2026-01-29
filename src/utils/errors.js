/**
 * JSON-RPC 2.0 Error Codes and Utilities
 * Implements standard error codes as per JSON-RPC 2.0 specification
 */

/**
 * Standard JSON-RPC 2.0 error codes
 */
export const ErrorCodes = {
  // Standard JSON-RPC errors
  PARSE_ERROR: -32700,      // Invalid JSON was received
  INVALID_REQUEST: -32600,  // The JSON sent is not a valid Request object
  METHOD_NOT_FOUND: -32601, // The method does not exist / is not available
  INVALID_PARAMS: -32602,   // Invalid method parameter(s)
  INTERNAL_ERROR: -32603,   // Internal JSON-RPC error

  // Server-defined errors (-32000 to -32099)
  TOOL_EXECUTION_ERROR: -32000,
  RESOURCE_NOT_FOUND: -32001,
  AUTHENTICATION_ERROR: -32002,
  VALIDATION_ERROR: -32003,
  RATE_LIMIT_ERROR: -32004,
  EXTERNAL_SERVICE_ERROR: -32005
};

/**
 * Error messages for standard codes
 */
const ErrorMessages = {
  [ErrorCodes.PARSE_ERROR]: 'Parse error: Invalid JSON',
  [ErrorCodes.INVALID_REQUEST]: 'Invalid request: Malformed JSON-RPC',
  [ErrorCodes.METHOD_NOT_FOUND]: 'Method not found',
  [ErrorCodes.INVALID_PARAMS]: 'Invalid params',
  [ErrorCodes.INTERNAL_ERROR]: 'Internal error',
  [ErrorCodes.TOOL_EXECUTION_ERROR]: 'Tool execution failed',
  [ErrorCodes.RESOURCE_NOT_FOUND]: 'Resource not found',
  [ErrorCodes.AUTHENTICATION_ERROR]: 'Authentication failed',
  [ErrorCodes.VALIDATION_ERROR]: 'Validation error',
  [ErrorCodes.RATE_LIMIT_ERROR]: 'Rate limit exceeded',
  [ErrorCodes.EXTERNAL_SERVICE_ERROR]: 'External service error'
};

/**
 * Custom error class for JSON-RPC errors
 */
export class JsonRpcError extends Error {
  /**
   * @param {number} code - JSON-RPC error code
   * @param {string} message - Error message
   * @param {*} data - Optional additional error data
   */
  constructor(code, message, data = null) {
    super(message);
    this.name = 'JsonRpcError';
    this.code = code;
    this.data = data;
  }

  /**
   * Convert to JSON-RPC error object
   * @returns {object} JSON-RPC error object
   */
  toJsonRpc() {
    const error = {
      code: this.code,
      message: this.message
    };
    if (this.data !== null) {
      error.data = this.data;
    }
    return error;
  }
}

/**
 * Create a JSON-RPC error response
 * @param {string|number|null} id - Request ID (null for parse errors)
 * @param {number} code - Error code
 * @param {string} message - Error message
 * @param {*} data - Optional additional data
 * @returns {object} JSON-RPC error response
 */
export const createErrorResponse = (id, code, message, data = null) => {
  const response = {
    jsonrpc: '2.0',
    id: id,
    error: {
      code,
      message: message || ErrorMessages[code] || 'Unknown error'
    }
  };

  if (data !== null) {
    response.error.data = data;
  }

  return response;
};

/**
 * Create a JSON-RPC success response
 * @param {string|number} id - Request ID
 * @param {*} result - Result data
 * @returns {object} JSON-RPC success response
 */
export const createSuccessResponse = (id, result) => {
  return {
    jsonrpc: '2.0',
    id,
    result
  };
};

/**
 * Factory functions for common errors
 */
export const Errors = {
  parseError: (data = null) =>
    new JsonRpcError(ErrorCodes.PARSE_ERROR, ErrorMessages[ErrorCodes.PARSE_ERROR], data),

  invalidRequest: (message = null, data = null) =>
    new JsonRpcError(
      ErrorCodes.INVALID_REQUEST,
      message || ErrorMessages[ErrorCodes.INVALID_REQUEST],
      data
    ),

  methodNotFound: (method) =>
    new JsonRpcError(
      ErrorCodes.METHOD_NOT_FOUND,
      `Method not found: ${method}`,
      { method }
    ),

  invalidParams: (message, data = null) =>
    new JsonRpcError(
      ErrorCodes.INVALID_PARAMS,
      message || ErrorMessages[ErrorCodes.INVALID_PARAMS],
      data
    ),

  internalError: (message = null, data = null) =>
    new JsonRpcError(
      ErrorCodes.INTERNAL_ERROR,
      message || ErrorMessages[ErrorCodes.INTERNAL_ERROR],
      data
    ),

  toolExecutionError: (toolName, message, data = null) =>
    new JsonRpcError(
      ErrorCodes.TOOL_EXECUTION_ERROR,
      `Tool '${toolName}' execution failed: ${message}`,
      { tool: toolName, ...data }
    ),

  resourceNotFound: (uri) =>
    new JsonRpcError(
      ErrorCodes.RESOURCE_NOT_FOUND,
      `Resource not found: ${uri}`,
      { uri }
    ),

  validationError: (field, message) =>
    new JsonRpcError(
      ErrorCodes.VALIDATION_ERROR,
      `Validation error for '${field}': ${message}`,
      { field }
    ),

  externalServiceError: (service, message) =>
    new JsonRpcError(
      ErrorCodes.EXTERNAL_SERVICE_ERROR,
      `External service '${service}' error: ${message}`,
      { service }
    )
};

/**
 * Validate JSON-RPC request structure
 * @param {object} request - Incoming request object
 * @throws {JsonRpcError} If request is invalid
 * @returns {boolean} True if valid
 */
export const validateJsonRpcRequest = (request) => {
  if (!request || typeof request !== 'object') {
    throw Errors.invalidRequest('Request must be an object');
  }

  if (request.jsonrpc !== '2.0') {
    throw Errors.invalidRequest('jsonrpc version must be "2.0"');
  }

  if (typeof request.method !== 'string' || request.method.length === 0) {
    throw Errors.invalidRequest('method must be a non-empty string');
  }

  // id is optional for notifications, but if present must be string or number
  if (request.id !== undefined && request.id !== null) {
    if (typeof request.id !== 'string' && typeof request.id !== 'number') {
      throw Errors.invalidRequest('id must be a string or number');
    }
  }

  // params is optional, but if present must be object or array
  if (request.params !== undefined) {
    if (typeof request.params !== 'object') {
      throw Errors.invalidRequest('params must be an object or array');
    }
  }

  return true;
};

/**
 * Check if request is a notification (no id field)
 * @param {object} request - JSON-RPC request
 * @returns {boolean} True if notification
 */
export const isNotification = (request) => {
  return request.id === undefined || request.id === null;
};
