/**
 * Compliance Validator Tool
 * Checks if actions comply with regulatory rules
 */

import { Errors } from '../utils/errors.js';

/**
 * Tool definition for MCP tools/list response
 */
export const complianceValidatorDefinition = {
  name: 'validate_compliance',
  description: 'Validates whether a proposed action complies with regulatory requirements based on jurisdiction and entity type. Returns compliance status, applicable regulations, and recommendations.',
  inputSchema: {
    type: 'object',
    properties: {
      actionType: {
        type: 'string',
        description: 'Type of action to validate (e.g., "data_transfer", "customer_onboarding", "transaction_processing", "marketing_communication")'
      },
      jurisdiction: {
        type: 'string',
        description: 'Regulatory jurisdiction (e.g., "US", "EU", "UK", "APAC", "global")'
      },
      entityType: {
        type: 'string',
        description: 'Type of entity involved (e.g., "individual", "business", "financial_institution", "government")'
      },
      dataCategories: {
        type: 'array',
        items: { type: 'string' },
        description: 'Categories of data involved (e.g., ["PII", "financial", "health", "biometric"])'
      },
      additionalContext: {
        type: 'object',
        description: 'Additional context for compliance evaluation',
        properties: {
          crossBorder: {
            type: 'boolean',
            description: 'Whether action involves cross-border data transfer'
          },
          consentObtained: {
            type: 'boolean',
            description: 'Whether explicit consent has been obtained'
          },
          dataRetentionDays: {
            type: 'number',
            description: 'Planned data retention period in days'
          }
        }
      }
    },
    required: ['actionType', 'jurisdiction']
  }
};

/**
 * Regulatory frameworks by jurisdiction
 */
const REGULATIONS = {
  US: {
    general: ['CCPA', 'FTC Act'],
    financial: ['GLBA', 'SOX', 'Dodd-Frank'],
    health: ['HIPAA'],
    children: ['COPPA']
  },
  EU: {
    general: ['GDPR'],
    financial: ['PSD2', 'MiFID II'],
    ePrivacy: ['ePrivacy Directive']
  },
  UK: {
    general: ['UK GDPR', 'DPA 2018'],
    financial: ['FCA Regulations']
  },
  APAC: {
    general: ['APEC Privacy Framework'],
    china: ['PIPL'],
    japan: ['APPI'],
    singapore: ['PDPA']
  },
  global: {
    general: ['ISO 27001', 'SOC 2']
  }
};

/**
 * Compliance rules by action type
 */
const COMPLIANCE_RULES = {
  data_transfer: {
    requirements: [
      'Data processing agreement required',
      'Legal basis for transfer must be established',
      'Data subject rights must be preserved'
    ],
    crossBorderRequirements: [
      'Standard Contractual Clauses (SCCs) may be required',
      'Adequacy decision assessment needed',
      'Transfer Impact Assessment recommended'
    ]
  },
  customer_onboarding: {
    requirements: [
      'KYC (Know Your Customer) verification',
      'AML (Anti-Money Laundering) screening',
      'Identity verification documentation',
      'Risk assessment completion'
    ],
    enhancedDueDiligence: [
      'Source of funds verification',
      'Enhanced monitoring requirements',
      'Senior management approval'
    ]
  },
  transaction_processing: {
    requirements: [
      'Transaction monitoring in place',
      'Fraud detection systems active',
      'Audit trail maintained'
    ],
    thresholdRequirements: [
      'CTR filing for transactions over threshold',
      'SAR filing when suspicious activity detected'
    ]
  },
  marketing_communication: {
    requirements: [
      'Consent verification',
      'Opt-out mechanism available',
      'Sender identification included',
      'Unsubscribe processing within timeframe'
    ],
    additionalRequirements: [
      'CAN-SPAM compliance (US)',
      'PECR compliance (UK)',
      'Consent records maintained'
    ]
  }
};

/**
 * Data category specific requirements
 */
const DATA_REQUIREMENTS = {
  PII: ['Data minimization', 'Purpose limitation', 'Access controls'],
  financial: ['Encryption at rest and in transit', 'PCI DSS compliance', 'Audit logging'],
  health: ['HIPAA safeguards', 'BAA agreements', 'Minimum necessary standard'],
  biometric: ['Explicit consent required', 'Secure storage', 'Retention limits']
};

/**
 * Evaluate compliance for the given parameters
 * @param {object} params - Compliance check parameters
 * @returns {object} Compliance evaluation result
 */
const evaluateCompliance = (params) => {
  const {
    actionType,
    jurisdiction,
    entityType = 'individual',
    dataCategories = [],
    additionalContext = {}
  } = params;

  const issues = [];
  const recommendations = [];
  const applicableRegulations = [];

  // Get applicable regulations for jurisdiction
  const jurisdictionRegs = REGULATIONS[jurisdiction.toUpperCase()] || REGULATIONS.global;
  applicableRegulations.push(...(jurisdictionRegs.general || []));

  // Add sector-specific regulations
  if (dataCategories.includes('financial')) {
    applicableRegulations.push(...(jurisdictionRegs.financial || []));
  }
  if (dataCategories.includes('health')) {
    applicableRegulations.push(...(jurisdictionRegs.health || []));
  }

  // Get action-specific rules
  const actionRules = COMPLIANCE_RULES[actionType.toLowerCase()];
  if (!actionRules) {
    recommendations.push(`Action type '${actionType}' not in standard ruleset - manual review recommended`);
  } else {
    // Check base requirements
    recommendations.push(...actionRules.requirements.map(req => `Ensure: ${req}`));

    // Cross-border specific checks
    if (additionalContext.crossBorder) {
      if (actionRules.crossBorderRequirements) {
        recommendations.push(...actionRules.crossBorderRequirements.map(req => `Cross-border: ${req}`));
      }
      if (jurisdiction.toUpperCase() === 'EU') {
        issues.push('Cross-border transfer from EU requires adequate safeguards (SCCs, BCRs, or adequacy decision)');
      }
    }

    // Consent checks
    if (actionType.toLowerCase() === 'marketing_communication' && !additionalContext.consentObtained) {
      issues.push('Marketing communications require explicit consent under GDPR/CCPA');
    }

    // Data retention checks
    if (additionalContext.dataRetentionDays && additionalContext.dataRetentionDays > 365 * 7) {
      issues.push('Data retention exceeds 7 years - verify regulatory justification');
    }
  }

  // Check data category requirements
  for (const category of dataCategories) {
    const catReqs = DATA_REQUIREMENTS[category.toLowerCase()];
    if (catReqs) {
      recommendations.push(...catReqs.map(req => `[${category}] ${req}`));
    }
  }

  // Entity-specific requirements
  if (entityType === 'financial_institution') {
    recommendations.push('Enhanced due diligence required for financial institution counterparties');
    applicableRegulations.push('Bank Secrecy Act (if US)');
  }

  // Determine overall compliance status
  const isCompliant = issues.length === 0;

  return {
    compliant: isCompliant,
    issues,
    recommendations,
    applicableRegulations: [...new Set(applicableRegulations)], // Remove duplicates
    riskLevel: issues.length >= 3 ? 'High' : issues.length >= 1 ? 'Medium' : 'Low'
  };
};

/**
 * Execute the compliance validator tool
 * @param {object} args - Tool arguments
 * @returns {Promise<object>} MCP tool response
 */
export const executeComplianceValidator = async (args) => {
  // Validate required parameters
  if (!args.actionType || typeof args.actionType !== 'string') {
    throw Errors.invalidParams('actionType is required and must be a string');
  }

  if (!args.jurisdiction || typeof args.jurisdiction !== 'string') {
    throw Errors.invalidParams('jurisdiction is required and must be a string');
  }

  // Evaluate compliance
  const evaluation = evaluateCompliance(args);

  // Format response text
  const responseText = `
**Compliance Validation Report**

**Status:** ${evaluation.compliant ? '✅ COMPLIANT' : '⚠️ COMPLIANCE ISSUES DETECTED'}
**Risk Level:** ${evaluation.riskLevel}

**Action:** ${args.actionType}
**Jurisdiction:** ${args.jurisdiction}
**Entity Type:** ${args.entityType || 'Not specified'}

**Applicable Regulations:**
${evaluation.applicableRegulations.map(r => `• ${r}`).join('\n')}

${evaluation.issues.length > 0 ? `**Issues Requiring Attention:**
${evaluation.issues.map(i => `⚠️ ${i}`).join('\n')}
` : ''}
**Recommendations:**
${evaluation.recommendations.map(r => `• ${r}`).join('\n')}

---
*This is an automated compliance assessment. Final compliance determination should be verified by qualified compliance personnel.*
`.trim();

  return {
    content: [
      {
        type: 'text',
        text: responseText
      }
    ],
    _meta: {
      compliant: evaluation.compliant,
      riskLevel: evaluation.riskLevel,
      issueCount: evaluation.issues.length,
      regulationCount: evaluation.applicableRegulations.length
    }
  };
};
