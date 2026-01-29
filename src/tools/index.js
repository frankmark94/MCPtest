/**
 * Tools Registry
 * Central registry for all MCP tools
 */

import { fraudCheckerDefinition, executeFraudChecker } from './fraudChecker.js';
import { complianceValidatorDefinition, executeComplianceValidator } from './complianceValidator.js';
import { knowledgeRetrieverDefinition, executeKnowledgeRetriever } from './knowledgeRetriever.js';
import { Errors } from '../utils/errors.js';
import { logToolInvocation } from '../utils/logger.js';

/**
 * Tool definitions for tools/list response
 */
export const toolDefinitions = [
  fraudCheckerDefinition,
  complianceValidatorDefinition,
  knowledgeRetrieverDefinition
];

/**
 * Tool executors mapping
 */
const toolExecutors = {
  check_fraud_risk: executeFraudChecker,
  validate_compliance: executeComplianceValidator,
  search_knowledge_base: executeKnowledgeRetriever
};

/**
 * Get list of all available tools
 * @param {object} params - Optional pagination params
 * @returns {object} Tools list response
 */
export const getToolsList = (params = {}) => {
  // MCP supports optional pagination via cursor
  // For simplicity, we return all tools (can implement pagination if needed)
  return {
    tools: toolDefinitions
  };
};

/**
 * Execute a tool by name
 * @param {string} name - Tool name
 * @param {object} args - Tool arguments
 * @param {object} reqLogger - Request logger for tracing
 * @returns {Promise<object>} Tool execution result
 */
export const executeTool = async (name, args, reqLogger) => {
  const executor = toolExecutors[name];

  if (!executor) {
    throw Errors.methodNotFound(`Tool '${name}' not found. Available tools: ${Object.keys(toolExecutors).join(', ')}`);
  }

  const startTime = Date.now();
  let success = false;

  try {
    const result = await executor(args);
    success = true;
    return result;
  } finally {
    const durationMs = Date.now() - startTime;
    logToolInvocation(reqLogger, name, durationMs, success);
  }
};

/**
 * Check if a tool exists
 * @param {string} name - Tool name
 * @returns {boolean} True if tool exists
 */
export const toolExists = (name) => {
  return name in toolExecutors;
};

/**
 * Get tool definition by name
 * @param {string} name - Tool name
 * @returns {object|null} Tool definition or null
 */
export const getToolDefinition = (name) => {
  return toolDefinitions.find(t => t.name === name) || null;
};
