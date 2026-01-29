/**
 * Fraud Risk Checker Tool
 * Analyzes transaction parameters against rule-based heuristics
 */

import { Errors } from '../utils/errors.js';

/**
 * Tool definition for MCP tools/list response
 */
export const fraudCheckerDefinition = {
  name: 'check_fraud_risk',
  description: 'Analyzes a financial transaction for fraud indicators using rule-based heuristics. Returns a risk score (0-100), risk level (Low/Medium/High), and detailed reasoning for the assessment.',
  inputSchema: {
    type: 'object',
    properties: {
      transactionAmount: {
        type: 'number',
        description: 'Transaction amount in the base currency (e.g., USD)'
      },
      merchantCategory: {
        type: 'string',
        description: 'Merchant category code or description (e.g., "electronics", "gambling", "travel")'
      },
      location: {
        type: 'string',
        description: 'Transaction location (city, country, or "online")'
      },
      timestamp: {
        type: 'string',
        description: 'ISO 8601 timestamp of the transaction'
      },
      customerHistory: {
        type: 'object',
        description: 'Optional customer transaction history context',
        properties: {
          averageTransaction: {
            type: 'number',
            description: 'Customer average transaction amount'
          },
          accountAgeDays: {
            type: 'number',
            description: 'Days since account creation'
          },
          previousFraudFlags: {
            type: 'number',
            description: 'Number of previous fraud flags'
          }
        }
      }
    },
    required: ['transactionAmount']
  }
};

/**
 * High-risk merchant categories
 */
const HIGH_RISK_CATEGORIES = [
  'gambling',
  'casino',
  'cryptocurrency',
  'money_transfer',
  'adult_entertainment',
  'firearms'
];

/**
 * Medium-risk merchant categories
 */
const MEDIUM_RISK_CATEGORIES = [
  'electronics',
  'jewelry',
  'travel',
  'luxury_goods',
  'gift_cards'
];

/**
 * High-risk locations
 */
const HIGH_RISK_LOCATIONS = [
  'anonymous_proxy',
  'tor_exit_node'
];

/**
 * Calculate risk score based on transaction parameters
 * @param {object} params - Transaction parameters
 * @returns {object} Risk assessment result
 */
const calculateRiskScore = (params) => {
  const {
    transactionAmount,
    merchantCategory = 'unknown',
    location = 'unknown',
    timestamp,
    customerHistory = {}
  } = params;

  let score = 0;
  const reasons = [];

  // Amount-based risk factors
  if (transactionAmount > 10000) {
    score += 30;
    reasons.push(`High transaction amount: $${transactionAmount.toLocaleString()}`);
  } else if (transactionAmount > 5000) {
    score += 15;
    reasons.push(`Elevated transaction amount: $${transactionAmount.toLocaleString()}`);
  } else if (transactionAmount > 1000) {
    score += 5;
    reasons.push(`Moderate transaction amount: $${transactionAmount.toLocaleString()}`);
  }

  // Merchant category risk
  const categoryLower = merchantCategory.toLowerCase();
  if (HIGH_RISK_CATEGORIES.some(cat => categoryLower.includes(cat))) {
    score += 25;
    reasons.push(`High-risk merchant category: ${merchantCategory}`);
  } else if (MEDIUM_RISK_CATEGORIES.some(cat => categoryLower.includes(cat))) {
    score += 10;
    reasons.push(`Medium-risk merchant category: ${merchantCategory}`);
  }

  // Location-based risk
  const locationLower = location.toLowerCase();
  if (HIGH_RISK_LOCATIONS.some(loc => locationLower.includes(loc))) {
    score += 35;
    reasons.push(`High-risk location detected: ${location}`);
  } else if (locationLower === 'online' || locationLower === 'internet') {
    score += 5;
    reasons.push('Online transaction (slightly elevated risk)');
  }

  // Time-based risk (unusual hours)
  if (timestamp) {
    try {
      const txTime = new Date(timestamp);
      const hour = txTime.getUTCHours();
      if (hour >= 1 && hour <= 5) {
        score += 10;
        reasons.push('Transaction during unusual hours (1 AM - 5 AM UTC)');
      }
    } catch (e) {
      // Invalid timestamp, skip time-based analysis
    }
  }

  // Customer history risk factors
  if (customerHistory.averageTransaction) {
    const ratio = transactionAmount / customerHistory.averageTransaction;
    if (ratio > 10) {
      score += 25;
      reasons.push(`Transaction is ${ratio.toFixed(1)}x higher than customer average`);
    } else if (ratio > 5) {
      score += 15;
      reasons.push(`Transaction is ${ratio.toFixed(1)}x higher than customer average`);
    } else if (ratio > 3) {
      score += 5;
      reasons.push(`Transaction is ${ratio.toFixed(1)}x higher than customer average`);
    }
  }

  if (customerHistory.accountAgeDays !== undefined && customerHistory.accountAgeDays < 30) {
    score += 15;
    reasons.push(`New account (${customerHistory.accountAgeDays} days old)`);
  }

  if (customerHistory.previousFraudFlags && customerHistory.previousFraudFlags > 0) {
    score += 20 * Math.min(customerHistory.previousFraudFlags, 3);
    reasons.push(`Previous fraud flags on account: ${customerHistory.previousFraudFlags}`);
  }

  // Cap score at 100
  score = Math.min(score, 100);

  // Determine risk level
  let riskLevel;
  let recommendation;
  if (score >= 70) {
    riskLevel = 'High';
    recommendation = 'Block transaction and require manual review';
  } else if (score >= 40) {
    riskLevel = 'Medium';
    recommendation = 'Request additional verification (e.g., OTP, security question)';
  } else {
    riskLevel = 'Low';
    recommendation = 'Approve transaction';
  }

  return {
    score,
    riskLevel,
    recommendation,
    reasons: reasons.length > 0 ? reasons : ['No significant risk factors detected']
  };
};

/**
 * Execute the fraud risk checker tool
 * @param {object} args - Tool arguments
 * @returns {Promise<object>} MCP tool response
 */
export const executeFraudChecker = async (args) => {
  // Validate required parameters
  if (args.transactionAmount === undefined || args.transactionAmount === null) {
    throw Errors.invalidParams('transactionAmount is required');
  }

  if (typeof args.transactionAmount !== 'number' || args.transactionAmount < 0) {
    throw Errors.invalidParams('transactionAmount must be a non-negative number');
  }

  // Calculate risk assessment
  const assessment = calculateRiskScore(args);

  // Format response text
  const responseText = `
**Fraud Risk Analysis**

**Risk Score:** ${assessment.score}/100
**Risk Level:** ${assessment.riskLevel}
**Recommendation:** ${assessment.recommendation}

**Risk Factors:**
${assessment.reasons.map(r => `• ${r}`).join('\n')}

**Transaction Details:**
• Amount: $${args.transactionAmount.toLocaleString()}
• Category: ${args.merchantCategory || 'Not specified'}
• Location: ${args.location || 'Not specified'}
• Timestamp: ${args.timestamp || 'Not specified'}
`.trim();

  return {
    content: [
      {
        type: 'text',
        text: responseText
      }
    ],
    _meta: {
      score: assessment.score,
      riskLevel: assessment.riskLevel,
      recommendation: assessment.recommendation
    }
  };
};
