/**
 * Knowledge Retriever Tool
 * Queries a simulated knowledge base for relevant documents and answers
 */

import { Errors } from '../utils/errors.js';

/**
 * Tool definition for MCP tools/list response
 */
export const knowledgeRetrieverDefinition = {
  name: 'search_knowledge_base',
  description: 'Searches the knowledge base for relevant documents, articles, and answers. Returns matching content with citations and relevance scores.',
  inputSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'Search query or question to find relevant knowledge'
      },
      context: {
        type: 'string',
        description: 'Additional context to improve search relevance (e.g., "customer support", "technical documentation", "policy")'
      },
      maxResults: {
        type: 'number',
        description: 'Maximum number of results to return (default: 5, max: 20)'
      },
      filters: {
        type: 'object',
        description: 'Optional filters to narrow search',
        properties: {
          category: {
            type: 'string',
            description: 'Document category filter'
          },
          dateFrom: {
            type: 'string',
            description: 'Filter documents from this date (ISO 8601)'
          },
          dateTo: {
            type: 'string',
            description: 'Filter documents up to this date (ISO 8601)'
          }
        }
      }
    },
    required: ['query']
  }
};

/**
 * Simulated knowledge base entries
 * In production, this would connect to a real knowledge base, vector database, or search engine
 */
const KNOWLEDGE_BASE = [
  {
    id: 'KB-001',
    title: 'Password Reset Procedure',
    category: 'customer_support',
    content: 'To reset your password: 1) Click "Forgot Password" on the login page, 2) Enter your registered email address, 3) Check your email for the reset link (valid for 24 hours), 4) Create a new password meeting security requirements (min 8 characters, uppercase, lowercase, number, special character).',
    keywords: ['password', 'reset', 'forgot', 'login', 'security', 'account'],
    lastUpdated: '2024-01-15',
    relevanceBoost: 1.2
  },
  {
    id: 'KB-002',
    title: 'Account Verification Requirements',
    category: 'compliance',
    content: 'All new accounts require identity verification within 30 days. Acceptable documents: government-issued photo ID (passport, driver\'s license), proof of address dated within 90 days (utility bill, bank statement). Business accounts additionally require: certificate of incorporation, beneficial ownership declaration.',
    keywords: ['verification', 'identity', 'kyc', 'documents', 'account', 'compliance'],
    lastUpdated: '2024-02-01',
    relevanceBoost: 1.0
  },
  {
    id: 'KB-003',
    title: 'Transaction Limits and Fees',
    category: 'product_info',
    content: 'Standard account limits: Daily transfer limit $10,000, Monthly limit $50,000. Premium accounts: Daily $50,000, Monthly $250,000. Transaction fees: Domestic transfers free, International transfers 1.5% (min $5, max $50). Wire transfers: $25 domestic, $45 international.',
    keywords: ['limits', 'fees', 'transfer', 'transaction', 'payment', 'wire', 'international'],
    lastUpdated: '2024-01-20',
    relevanceBoost: 1.1
  },
  {
    id: 'KB-004',
    title: 'Two-Factor Authentication Setup',
    category: 'security',
    content: 'Enable 2FA for enhanced security: 1) Go to Settings > Security, 2) Select "Enable Two-Factor Authentication", 3) Choose method: Authenticator app (recommended) or SMS, 4) Scan QR code or enter phone number, 5) Enter verification code to confirm. Backup codes are provided - store securely.',
    keywords: ['2fa', 'two-factor', 'authentication', 'security', 'otp', 'authenticator'],
    lastUpdated: '2024-02-10',
    relevanceBoost: 1.3
  },
  {
    id: 'KB-005',
    title: 'Dispute Resolution Process',
    category: 'customer_support',
    content: 'To dispute a transaction: 1) Report within 60 days of statement date, 2) Provide transaction details and reason for dispute, 3) Provisional credit may be issued within 10 business days, 4) Investigation completed within 45 days (90 days for international). Contact support@example.com or call 1-800-XXX-XXXX.',
    keywords: ['dispute', 'chargeback', 'fraud', 'unauthorized', 'refund', 'transaction'],
    lastUpdated: '2024-01-25',
    relevanceBoost: 1.0
  },
  {
    id: 'KB-006',
    title: 'API Integration Guide',
    category: 'technical',
    content: 'REST API base URL: https://api.example.com/v2. Authentication: Bearer token in Authorization header. Rate limits: 100 requests/minute (standard), 1000/minute (enterprise). Webhooks available for real-time notifications. SDKs available for Python, Node.js, Java, and .NET.',
    keywords: ['api', 'integration', 'developer', 'webhook', 'sdk', 'rest', 'authentication'],
    lastUpdated: '2024-02-15',
    relevanceBoost: 1.0
  },
  {
    id: 'KB-007',
    title: 'Data Privacy and GDPR Compliance',
    category: 'compliance',
    content: 'We are GDPR compliant. Your rights include: Access your data, Request data portability, Request erasure ("right to be forgotten"), Object to processing. Data retention: Transaction records 7 years, Marketing preferences until withdrawn. Submit requests to privacy@example.com.',
    keywords: ['gdpr', 'privacy', 'data', 'compliance', 'erasure', 'rights', 'retention'],
    lastUpdated: '2024-02-05',
    relevanceBoost: 1.1
  },
  {
    id: 'KB-008',
    title: 'Mobile App Features',
    category: 'product_info',
    content: 'Mobile app features: Biometric login (Face ID, Touch ID), Real-time push notifications, Mobile check deposit, Card freeze/unfreeze, Spending insights and budgets, Bill pay and scheduled transfers. Available on iOS 14+ and Android 10+. Download from App Store or Google Play.',
    keywords: ['mobile', 'app', 'biometric', 'notifications', 'ios', 'android', 'features'],
    lastUpdated: '2024-01-30',
    relevanceBoost: 1.0
  },
  {
    id: 'KB-009',
    title: 'Business Account Benefits',
    category: 'product_info',
    content: 'Business account features: Multi-user access with role permissions, Bulk payment processing, Integration with accounting software (QuickBooks, Xero), Dedicated relationship manager, Higher transaction limits, Custom reporting and analytics. Apply online or visit a branch.',
    keywords: ['business', 'corporate', 'multi-user', 'bulk', 'payments', 'accounting', 'enterprise'],
    lastUpdated: '2024-02-08',
    relevanceBoost: 1.0
  },
  {
    id: 'KB-010',
    title: 'Fraud Prevention Tips',
    category: 'security',
    content: 'Protect your account: Never share passwords or OTPs, Verify sender before clicking links, Enable transaction alerts, Review statements regularly, Use unique passwords, Report suspicious activity immediately. We will never ask for your password via email or phone.',
    keywords: ['fraud', 'phishing', 'security', 'scam', 'protection', 'prevention', 'tips'],
    lastUpdated: '2024-02-12',
    relevanceBoost: 1.2
  }
];

/**
 * Calculate relevance score between query and document
 * @param {string} query - Search query
 * @param {object} doc - Knowledge base document
 * @param {string} context - Search context
 * @returns {number} Relevance score (0-1)
 */
const calculateRelevance = (query, doc, context) => {
  const queryLower = query.toLowerCase();
  const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2);

  let score = 0;

  // Keyword matching
  const keywordMatches = doc.keywords.filter(kw =>
    queryLower.includes(kw) || queryWords.some(qw => kw.includes(qw) || qw.includes(kw))
  );
  score += (keywordMatches.length / doc.keywords.length) * 0.4;

  // Title matching
  const titleLower = doc.title.toLowerCase();
  if (queryWords.some(w => titleLower.includes(w))) {
    score += 0.3;
  }

  // Content matching
  const contentLower = doc.content.toLowerCase();
  const contentMatches = queryWords.filter(w => contentLower.includes(w));
  score += (contentMatches.length / queryWords.length) * 0.2;

  // Context matching
  if (context) {
    const contextLower = context.toLowerCase();
    if (doc.category.includes(contextLower) || contextLower.includes(doc.category)) {
      score += 0.1;
    }
  }

  // Apply relevance boost
  score *= doc.relevanceBoost;

  // Cap at 1.0
  return Math.min(score, 1.0);
};

/**
 * Search the knowledge base
 * @param {object} params - Search parameters
 * @returns {object[]} Search results
 */
const searchKnowledgeBase = (params) => {
  const {
    query,
    context = '',
    maxResults = 5,
    filters = {}
  } = params;

  // Filter documents
  let candidates = KNOWLEDGE_BASE.filter(doc => {
    if (filters.category && doc.category !== filters.category) {
      return false;
    }
    if (filters.dateFrom && doc.lastUpdated < filters.dateFrom) {
      return false;
    }
    if (filters.dateTo && doc.lastUpdated > filters.dateTo) {
      return false;
    }
    return true;
  });

  // Calculate relevance scores
  const scoredResults = candidates.map(doc => ({
    ...doc,
    relevanceScore: calculateRelevance(query, doc, context)
  }));

  // Sort by relevance and take top results
  const sortedResults = scoredResults
    .filter(r => r.relevanceScore > 0.1) // Minimum relevance threshold
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, Math.min(maxResults, 20));

  return sortedResults;
};

/**
 * Execute the knowledge retriever tool
 * @param {object} args - Tool arguments
 * @returns {Promise<object>} MCP tool response
 */
export const executeKnowledgeRetriever = async (args) => {
  // Validate required parameters
  if (!args.query || typeof args.query !== 'string') {
    throw Errors.invalidParams('query is required and must be a string');
  }

  if (args.query.trim().length < 2) {
    throw Errors.invalidParams('query must be at least 2 characters');
  }

  // Validate maxResults if provided
  if (args.maxResults !== undefined) {
    if (typeof args.maxResults !== 'number' || args.maxResults < 1 || args.maxResults > 20) {
      throw Errors.invalidParams('maxResults must be a number between 1 and 20');
    }
  }

  // Search knowledge base
  const results = searchKnowledgeBase(args);

  // Format response text
  let responseText;

  if (results.length === 0) {
    responseText = `
**Knowledge Base Search Results**

**Query:** "${args.query}"
${args.context ? `**Context:** ${args.context}` : ''}

No relevant results found. Try:
• Using different keywords
• Broadening your search terms
• Removing filters

If you need assistance, please contact support.
`.trim();
  } else {
    responseText = `
**Knowledge Base Search Results**

**Query:** "${args.query}"
${args.context ? `**Context:** ${args.context}` : ''}
**Results Found:** ${results.length}

---

${results.map((r, i) => `
### ${i + 1}. ${r.title}

**ID:** ${r.id} | **Category:** ${r.category} | **Relevance:** ${(r.relevanceScore * 100).toFixed(0)}%
**Last Updated:** ${r.lastUpdated}

${r.content}
`).join('\n---\n')}

---
*Results ranked by relevance. For more detailed information, reference the document ID.*
`.trim();
  }

  return {
    content: [
      {
        type: 'text',
        text: responseText
      }
    ],
    _meta: {
      resultCount: results.length,
      query: args.query,
      topResult: results.length > 0 ? results[0].id : null
    }
  };
};
