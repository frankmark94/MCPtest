/**
 * Resources Registry
 * Provides access to data sources via MCP resources protocol
 */

import { Errors } from '../utils/errors.js';

/**
 * Available resources (simulated)
 * In production, these would connect to actual data sources
 */
const RESOURCES = [
  {
    uri: 'pega://config/fraud-rules',
    name: 'Fraud Detection Rules',
    description: 'Current fraud detection rule configuration',
    mimeType: 'application/json'
  },
  {
    uri: 'pega://config/compliance-matrix',
    name: 'Compliance Matrix',
    description: 'Regulatory compliance requirements matrix',
    mimeType: 'application/json'
  },
  {
    uri: 'pega://data/knowledge-categories',
    name: 'Knowledge Base Categories',
    description: 'List of available knowledge base categories',
    mimeType: 'application/json'
  }
];

/**
 * Resource content providers
 */
const resourceContent = {
  'pega://config/fraud-rules': () => ({
    version: '1.0.0',
    lastUpdated: '2024-02-15',
    rules: {
      highRiskCategories: ['gambling', 'casino', 'cryptocurrency', 'money_transfer'],
      mediumRiskCategories: ['electronics', 'jewelry', 'travel', 'luxury_goods'],
      thresholds: {
        highAmountThreshold: 10000,
        mediumAmountThreshold: 5000,
        unusualHoursStart: 1,
        unusualHoursEnd: 5
      },
      scoring: {
        highAmount: 30,
        mediumAmount: 15,
        highRiskCategory: 25,
        mediumRiskCategory: 10,
        unusualHours: 10
      }
    }
  }),

  'pega://config/compliance-matrix': () => ({
    version: '1.0.0',
    lastUpdated: '2024-02-15',
    jurisdictions: ['US', 'EU', 'UK', 'APAC'],
    actionTypes: ['data_transfer', 'customer_onboarding', 'transaction_processing', 'marketing_communication'],
    regulations: {
      US: ['CCPA', 'GLBA', 'HIPAA', 'COPPA', 'SOX'],
      EU: ['GDPR', 'PSD2', 'MiFID II', 'ePrivacy Directive'],
      UK: ['UK GDPR', 'DPA 2018', 'FCA Regulations'],
      APAC: ['PIPL', 'APPI', 'PDPA']
    }
  }),

  'pega://data/knowledge-categories': () => ({
    version: '1.0.0',
    lastUpdated: '2024-02-15',
    categories: [
      { id: 'customer_support', name: 'Customer Support', articleCount: 45 },
      { id: 'compliance', name: 'Compliance', articleCount: 23 },
      { id: 'product_info', name: 'Product Information', articleCount: 67 },
      { id: 'security', name: 'Security', articleCount: 31 },
      { id: 'technical', name: 'Technical Documentation', articleCount: 89 }
    ]
  })
};

/**
 * Get list of available resources
 * @param {object} params - Optional pagination params
 * @returns {object} Resources list response
 */
export const getResourcesList = (params = {}) => {
  return {
    resources: RESOURCES.map(r => ({
      uri: r.uri,
      name: r.name,
      description: r.description,
      mimeType: r.mimeType
    }))
  };
};

/**
 * Read a specific resource
 * @param {string} uri - Resource URI
 * @returns {object} Resource content
 */
export const readResource = (uri) => {
  const contentProvider = resourceContent[uri];

  if (!contentProvider) {
    throw Errors.resourceNotFound(uri);
  }

  const resource = RESOURCES.find(r => r.uri === uri);
  const content = contentProvider();

  return {
    contents: [
      {
        uri: uri,
        mimeType: resource.mimeType,
        text: JSON.stringify(content, null, 2)
      }
    ]
  };
};

/**
 * Check if a resource exists
 * @param {string} uri - Resource URI
 * @returns {boolean} True if resource exists
 */
export const resourceExists = (uri) => {
  return uri in resourceContent;
};
