/**
 * MCP Protocol Handler
 * Implements Model Context Protocol methods
 */

import {
  validateJsonRpcRequest,
  isNotification,
  createSuccessResponse,
  createErrorResponse,
  Errors,
  ErrorCodes
} from '../utils/errors.js';
import { logMcpRequest, logMcpResponse } from '../utils/logger.js';
import { getToolsList, executeTool } from '../tools/index.js';
import { getResourcesList, readResource } from '../resources/index.js';

/**
 * Server information
 */
const SERVER_INFO = {
  name: 'pega-mcp-server',
  version: '1.0.0'
};

/**
 * Supported protocol version
 */
const PROTOCOL_VERSION = '2025-06-18';

/**
 * Server capabilities
 */
const SERVER_CAPABILITIES = {
  tools: {},
  resources: {}
};

/**
 * Handle initialize method
 * Performs handshake and returns server capabilities
 * @param {object} params - Client capabilities and info
 * @returns {object} Server capabilities and info
 */
const handleInitialize = (params) => {
  // Log client info for debugging (not sensitive)
  const clientInfo = params?.clientInfo || {};

  return {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: SERVER_CAPABILITIES,
    serverInfo: SERVER_INFO
  };
};

/**
 * Handle tools/list method
 * Returns list of available tools
 * @param {object} params - Optional pagination params
 * @returns {object} Tools list
 */
const handleToolsList = (params) => {
  return getToolsList(params);
};

/**
 * Handle tools/call method
 * Executes a specific tool
 * @param {object} params - Tool name and arguments
 * @param {object} reqLogger - Request logger
 * @returns {Promise<object>} Tool execution result
 */
const handleToolsCall = async (params, reqLogger) => {
  const { name, arguments: args = {} } = params || {};

  if (!name || typeof name !== 'string') {
    throw Errors.invalidParams('Tool name is required');
  }

  return await executeTool(name, args, reqLogger);
};

/**
 * Handle resources/list method
 * Returns list of available resources
 * @param {object} params - Optional pagination params
 * @returns {object} Resources list
 */
const handleResourcesList = (params) => {
  return getResourcesList(params);
};

/**
 * Handle resources/read method
 * Reads a specific resource
 * @param {object} params - Resource URI
 * @returns {object} Resource content
 */
const handleResourcesRead = (params) => {
  const { uri } = params || {};

  if (!uri || typeof uri !== 'string') {
    throw Errors.invalidParams('Resource URI is required');
  }

  return readResource(uri);
};

/**
 * Handle notifications/initialized
 * Client signals it has completed initialization
 * @param {object} params - Optional params
 */
const handleInitialized = (params) => {
  // This is a notification, no response needed
  // Can be used for server-side initialization tracking
  return null;
};

/**
 * Method handlers registry
 */
const methodHandlers = {
  'initialize': { handler: handleInitialize, async: false },
  'notifications/initialized': { handler: handleInitialized, async: false, isNotification: true },
  'tools/list': { handler: handleToolsList, async: false },
  'tools/call': { handler: handleToolsCall, async: true },
  'resources/list': { handler: handleResourcesList, async: false },
  'resources/read': { handler: handleResourcesRead, async: false }
};

/**
 * Process a single JSON-RPC request
 * @param {object} request - JSON-RPC request object
 * @param {object} reqLogger - Request logger
 * @returns {Promise<object|null>} JSON-RPC response or null for notifications
 */
const processRequest = async (request, reqLogger) => {
  const startTime = Date.now();
  let isError = false;

  try {
    // Validate JSON-RPC structure
    validateJsonRpcRequest(request);

    const { id, method, params } = request;

    // Log request (sanitized)
    logMcpRequest(reqLogger, method, params);

    // Find handler
    const handlerInfo = methodHandlers[method];

    if (!handlerInfo) {
      throw Errors.methodNotFound(method);
    }

    // Execute handler
    let result;
    if (handlerInfo.async) {
      result = await handlerInfo.handler(params, reqLogger);
    } else {
      result = handlerInfo.handler(params, reqLogger);
    }

    // Handle notifications (no response)
    if (isNotification(request) || handlerInfo.isNotification) {
      return null;
    }

    // Return success response
    return createSuccessResponse(id, result);

  } catch (error) {
    isError = true;

    // Handle JSON-RPC errors
    if (error.code && error.code >= -32700 && error.code <= -32000) {
      return createErrorResponse(
        request?.id || null,
        error.code,
        error.message,
        error.data
      );
    }

    // Handle unexpected errors
    reqLogger.error('Unexpected error processing request', {
      error: error.message,
      stack: error.stack
    });

    return createErrorResponse(
      request?.id || null,
      ErrorCodes.INTERNAL_ERROR,
      'Internal server error',
      process.env.NODE_ENV === 'development' ? { message: error.message } : undefined
    );

  } finally {
    const durationMs = Date.now() - startTime;
    logMcpResponse(reqLogger, request?.method || 'unknown', isError, durationMs);
  }
};

/**
 * Main MCP request handler
 * Handles both single requests and batch requests
 * @param {object|array} body - Request body (single or batch)
 * @param {object} reqLogger - Request logger
 * @returns {Promise<object|array|null>} Response(s)
 */
export const handleMcpRequest = async (body, reqLogger) => {
  // Handle batch requests
  if (Array.isArray(body)) {
    if (body.length === 0) {
      return createErrorResponse(null, ErrorCodes.INVALID_REQUEST, 'Empty batch request');
    }

    const responses = await Promise.all(
      body.map(request => processRequest(request, reqLogger))
    );

    // Filter out null responses (notifications)
    const validResponses = responses.filter(r => r !== null);

    // If all were notifications, don't return anything
    return validResponses.length > 0 ? validResponses : null;
  }

  // Handle single request
  return processRequest(body, reqLogger);
};

/**
 * Get server info (for health/info endpoints)
 * @returns {object} Server information
 */
export const getServerInfo = () => ({
  ...SERVER_INFO,
  protocolVersion: PROTOCOL_VERSION,
  capabilities: SERVER_CAPABILITIES,
  availableMethods: Object.keys(methodHandlers)
});
