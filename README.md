# Pega MCP Server

A production-ready Model Context Protocol (MCP) server designed for integration with Pega GenAI agents. This server implements the MCP specification over HTTP transport using JSON-RPC 2.0 messaging.

## Features

- **MCP Protocol Compliant**: Full implementation of MCP specification (protocol version 2025-06-18)
- **JSON-RPC 2.0**: Standard-compliant request/response handling with batch support
- **Production Ready**: Structured logging, authentication, error handling, and graceful shutdown
- **Render Deployment**: Pre-configured for one-click deployment to Render
- **Example Tools**: Three fully-functional demo tools for hackathon/POC use

## Quick Start

### Prerequisites

- Node.js 18 or later
- npm or yarn

### Local Development

1. **Clone and install dependencies:**
   ```bash
   cd PegaMCPServer
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

3. **Start the server:**
   ```bash
   # Production mode
   npm start

   # Development mode (with auto-reload)
   npm run dev
   ```

4. **Verify server is running:**
   ```bash
   curl http://localhost:3000/health
   ```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Server information and capabilities |
| `/health` | GET | Health check (for monitoring) |
| `/mcp` | POST | Main MCP JSON-RPC endpoint |

## MCP Protocol Methods

### initialize

Performs protocol handshake between client and server.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-06-18",
    "capabilities": {},
    "clientInfo": {
      "name": "pega-agent",
      "version": "1.0.0"
    }
  }
}
```

**Response:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2025-06-18",
    "capabilities": {
      "tools": {},
      "resources": {}
    },
    "serverInfo": {
      "name": "pega-mcp-server",
      "version": "1.0.0"
    }
  }
}
```

### tools/list

Returns available tools.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list"
}
```

### tools/call

Executes a specific tool.

**Request:**
```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "check_fraud_risk",
    "arguments": {
      "transactionAmount": 5000,
      "merchantCategory": "electronics",
      "location": "online"
    }
  }
}
```

### resources/list

Returns available data resources.

### resources/read

Reads a specific resource by URI.

## Available Tools

### 1. Fraud Risk Checker (`check_fraud_risk`)

Analyzes transactions for fraud indicators using rule-based heuristics.

**Input Schema:**
```json
{
  "transactionAmount": 1000,        // Required: Transaction amount
  "merchantCategory": "electronics", // Optional: Merchant type
  "location": "online",              // Optional: Transaction location
  "timestamp": "2024-01-15T10:30:00Z", // Optional: ISO 8601 timestamp
  "customerHistory": {               // Optional: Customer context
    "averageTransaction": 200,
    "accountAgeDays": 30,
    "previousFraudFlags": 0
  }
}
```

**Output:**
- Risk score (0-100)
- Risk level (Low/Medium/High)
- Recommendation
- Detailed reasoning

### 2. Compliance Validator (`validate_compliance`)

Checks regulatory compliance for proposed actions.

**Input Schema:**
```json
{
  "actionType": "data_transfer",     // Required: Action type
  "jurisdiction": "EU",              // Required: Regulatory jurisdiction
  "entityType": "individual",        // Optional: Entity type
  "dataCategories": ["PII", "financial"], // Optional: Data types involved
  "additionalContext": {             // Optional: Additional context
    "crossBorder": true,
    "consentObtained": true,
    "dataRetentionDays": 365
  }
}
```

**Output:**
- Compliance status (compliant/non-compliant)
- Applicable regulations
- Issues requiring attention
- Recommendations

### 3. Knowledge Retriever (`search_knowledge_base`)

Searches the knowledge base for relevant information.

**Input Schema:**
```json
{
  "query": "password reset",         // Required: Search query
  "context": "customer_support",     // Optional: Context for relevance
  "maxResults": 5,                   // Optional: Max results (1-20)
  "filters": {                       // Optional: Search filters
    "category": "security",
    "dateFrom": "2024-01-01",
    "dateTo": "2024-12-31"
  }
}
```

**Output:**
- Matching documents with relevance scores
- Citations and document IDs

## Authentication

The server uses Bearer token authentication.

**Request Header:**
```
Authorization: Bearer your-token-here
```

Configure the expected token via the `AUTH_TOKEN` environment variable. If `AUTH_TOKEN` is not set, authentication is disabled (for local development).

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `NODE_ENV` | `development` | Environment (`development` or `production`) |
| `AUTH_TOKEN` | - | Bearer token for authentication |
| `LOG_LEVEL` | `info` | Logging level (`debug`, `info`, `warn`, `error`) |
| `CORS_ORIGINS` | - | Comma-separated allowed origins |

## Example curl Commands

### Health Check
```bash
curl http://localhost:3000/health
```

### Initialize (with auth)
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-06-18",
      "capabilities": {},
      "clientInfo": {"name": "test-client", "version": "1.0.0"}
    }
  }'
```

### List Tools
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/list"
  }'
```

### Call Fraud Checker
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "check_fraud_risk",
      "arguments": {
        "transactionAmount": 15000,
        "merchantCategory": "gambling",
        "location": "online"
      }
    }
  }'
```

### Call Compliance Validator
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '{
    "jsonrpc": "2.0",
    "id": 4,
    "method": "tools/call",
    "params": {
      "name": "validate_compliance",
      "arguments": {
        "actionType": "data_transfer",
        "jurisdiction": "EU",
        "dataCategories": ["PII"],
        "additionalContext": {"crossBorder": true}
      }
    }
  }'
```

### Call Knowledge Retriever
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '{
    "jsonrpc": "2.0",
    "id": 5,
    "method": "tools/call",
    "params": {
      "name": "search_knowledge_base",
      "arguments": {
        "query": "two factor authentication",
        "context": "security"
      }
    }
  }'
```

### Batch Request
```bash
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev-token-12345" \
  -d '[
    {"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
    {"jsonrpc": "2.0", "id": 2, "method": "resources/list"}
  ]'
```

## Deployment to Render

### Option 1: Using render.yaml Blueprint

1. Push code to a Git repository (GitHub, GitLab, etc.)
2. In Render Dashboard, click "New" > "Blueprint"
3. Connect your repository
4. Render will detect `render.yaml` and configure automatically
5. Note the generated `AUTH_TOKEN` in environment variables

### Option 2: Manual Setup

1. In Render Dashboard, click "New" > "Web Service"
2. Connect your repository
3. Configure:
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add environment variables:
   - `NODE_ENV`: `production`
   - `PORT`: `10000`
   - `AUTH_TOKEN`: (generate a secure token)
   - `CORS_ORIGINS`: Your Pega Cloud origins

### Post-Deployment

1. Note your Render URL: `https://your-service.onrender.com`
2. Test the health endpoint: `curl https://your-service.onrender.com/health`
3. Configure Pega GenAI agent with:
   - MCP URL: `https://your-service.onrender.com/mcp`
   - Authorization: Bearer token from `AUTH_TOKEN`

## Error Codes

| Code | Meaning |
|------|---------|
| -32700 | Parse error (invalid JSON) |
| -32600 | Invalid request (malformed JSON-RPC) |
| -32601 | Method not found |
| -32602 | Invalid params |
| -32603 | Internal error |
| -32000 | Tool execution error |
| -32001 | Resource not found |
| -32002 | Authentication error |
| -32003 | Validation error |

## Project Structure

```
PegaMCPServer/
├── src/
│   ├── index.js           # Main Express server
│   ├── handlers/
│   │   └── mcp.js         # MCP protocol handlers
│   ├── middleware/
│   │   ├── auth.js        # Authentication middleware
│   │   └── cors.js        # CORS configuration
│   ├── tools/
│   │   ├── index.js       # Tools registry
│   │   ├── fraudChecker.js
│   │   ├── complianceValidator.js
│   │   └── knowledgeRetriever.js
│   ├── resources/
│   │   └── index.js       # Resources registry
│   └── utils/
│       ├── errors.js      # Error handling utilities
│       └── logger.js      # Winston logger configuration
├── tests/
│   └── mcp.test.js        # Test suite
├── .env.example           # Environment template
├── .gitignore
├── package.json
├── render.yaml            # Render deployment config
└── README.md
```

## Testing

Run the test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

## Adding New Tools

1. Create a new file in `src/tools/`:
   ```javascript
   // src/tools/myNewTool.js
   export const myNewToolDefinition = {
     name: 'my_new_tool',
     description: 'Description of what this tool does',
     inputSchema: {
       type: 'object',
       properties: {
         param1: { type: 'string', description: 'Parameter 1' }
       },
       required: ['param1']
     }
   };

   export const executeMyNewTool = async (args) => {
     // Tool logic here
     return {
       content: [{ type: 'text', text: 'Result' }]
     };
   };
   ```

2. Register in `src/tools/index.js`:
   ```javascript
   import { myNewToolDefinition, executeMyNewTool } from './myNewTool.js';

   export const toolDefinitions = [
     // ... existing tools
     myNewToolDefinition
   ];

   const toolExecutors = {
     // ... existing executors
     my_new_tool: executeMyNewTool
   };
   ```

## License

MIT
