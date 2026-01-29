/**
 * MCP Server Test Suite
 * Tests for JSON-RPC 2.0 and MCP protocol compliance
 */

import { jest, describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';

// Set test environment
process.env.NODE_ENV = 'test';
process.env.AUTH_TOKEN = 'test-token-12345';
process.env.LOG_LEVEL = 'error'; // Reduce noise during tests

// Import app after setting env vars
const { default: app } = await import('../src/index.js');

const AUTH_HEADER = { Authorization: 'Bearer test-token-12345' };

describe('MCP Server', () => {

  // ==========================================================================
  // Health Check Tests
  // ==========================================================================

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.version).toBeDefined();
      expect(res.body.uptime).toBeDefined();
    });

    it('should not require authentication', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
    });
  });

  // ==========================================================================
  // Server Info Tests
  // ==========================================================================

  describe('GET /', () => {
    it('should return server information', async () => {
      const res = await request(app).get('/');

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Pega MCP Server');
      expect(res.body.protocolVersion).toBeDefined();
      expect(res.body.capabilities).toBeDefined();
    });
  });

  // ==========================================================================
  // Authentication Tests
  // ==========================================================================

  describe('Authentication', () => {
    it('should reject requests without auth token', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(-32002);
    });

    it('should reject requests with invalid auth token', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set('Authorization', 'Bearer invalid-token')
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe(-32002);
    });

    it('should accept requests with valid auth token', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.status).toBe(200);
      expect(res.body.result).toBeDefined();
    });
  });

  // ==========================================================================
  // JSON-RPC Protocol Tests
  // ==========================================================================

  describe('JSON-RPC 2.0 Protocol', () => {
    it('should return parse error for invalid JSON', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send('{ invalid json }');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe(-32700);
    });

    it('should return invalid request for missing jsonrpc version', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ id: 1, method: 'tools/list' });

      expect(res.status).toBe(200);
      expect(res.body.error.code).toBe(-32600);
    });

    it('should return invalid request for wrong jsonrpc version', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '1.0', id: 1, method: 'tools/list' });

      expect(res.status).toBe(200);
      expect(res.body.error.code).toBe(-32600);
    });

    it('should return method not found for unknown method', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'unknown/method' });

      expect(res.status).toBe(200);
      expect(res.body.error.code).toBe(-32601);
    });

    it('should include request id in response', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 'test-id-123', method: 'tools/list' });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe('test-id-123');
    });

    it('should handle batch requests', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send([
          { jsonrpc: '2.0', id: 1, method: 'tools/list' },
          { jsonrpc: '2.0', id: 2, method: 'resources/list' }
        ]);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });

  // ==========================================================================
  // MCP Initialize Tests
  // ==========================================================================

  describe('MCP initialize', () => {
    it('should return server capabilities', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-06-18',
            capabilities: {},
            clientInfo: { name: 'test-client', version: '1.0.0' }
          }
        });

      expect(res.status).toBe(200);
      expect(res.body.result.protocolVersion).toBe('2025-06-18');
      expect(res.body.result.capabilities.tools).toBeDefined();
      expect(res.body.result.capabilities.resources).toBeDefined();
      expect(res.body.result.serverInfo.name).toBe('pega-mcp-server');
    });
  });

  // ==========================================================================
  // MCP Tools Tests
  // ==========================================================================

  describe('MCP tools/list', () => {
    it('should return list of available tools', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.status).toBe(200);
      expect(res.body.result.tools).toBeDefined();
      expect(Array.isArray(res.body.result.tools)).toBe(true);
      expect(res.body.result.tools.length).toBeGreaterThan(0);

      // Check tool structure
      const tool = res.body.result.tools[0];
      expect(tool.name).toBeDefined();
      expect(tool.description).toBeDefined();
      expect(tool.inputSchema).toBeDefined();
    });

    it('should include all expected tools', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      const toolNames = res.body.result.tools.map(t => t.name);
      expect(toolNames).toContain('check_fraud_risk');
      expect(toolNames).toContain('validate_compliance');
      expect(toolNames).toContain('search_knowledge_base');
    });
  });

  describe('MCP tools/call', () => {
    describe('check_fraud_risk', () => {
      it('should analyze low risk transaction', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'check_fraud_risk',
              arguments: {
                transactionAmount: 50,
                merchantCategory: 'grocery',
                location: 'local'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.result.content).toBeDefined();
        expect(res.body.result.content[0].type).toBe('text');
        expect(res.body.result.content[0].text).toContain('Low');
      });

      it('should analyze high risk transaction', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'check_fraud_risk',
              arguments: {
                transactionAmount: 15000,
                merchantCategory: 'gambling',
                location: 'online'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.result.content[0].text).toContain('High');
      });

      it('should return error for missing required param', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'check_fraud_risk',
              arguments: {
                merchantCategory: 'electronics'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.error).toBeDefined();
        expect(res.body.error.code).toBe(-32602);
      });
    });

    describe('validate_compliance', () => {
      it('should validate EU data transfer', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'validate_compliance',
              arguments: {
                actionType: 'data_transfer',
                jurisdiction: 'EU',
                dataCategories: ['PII'],
                additionalContext: { crossBorder: true }
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.result.content).toBeDefined();
        expect(res.body.result.content[0].text).toContain('GDPR');
      });

      it('should return error for missing jurisdiction', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'validate_compliance',
              arguments: {
                actionType: 'data_transfer'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.error.code).toBe(-32602);
      });
    });

    describe('search_knowledge_base', () => {
      it('should find relevant results', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'search_knowledge_base',
              arguments: {
                query: 'password reset',
                context: 'customer_support'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.result.content).toBeDefined();
        expect(res.body.result.content[0].text).toContain('Password');
      });

      it('should handle no results gracefully', async () => {
        const res = await request(app)
          .post('/mcp')
          .set('Content-Type', 'application/json')
          .set(AUTH_HEADER)
          .send({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: {
              name: 'search_knowledge_base',
              arguments: {
                query: 'xyzzynonexistent12345'
              }
            }
          });

        expect(res.status).toBe(200);
        expect(res.body.result.content[0].text).toContain('No relevant results');
      });
    });

    it('should return error for unknown tool', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'nonexistent_tool',
            arguments: {}
          }
        });

      expect(res.status).toBe(200);
      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe(-32601);
    });
  });

  // ==========================================================================
  // MCP Resources Tests
  // ==========================================================================

  describe('MCP resources/list', () => {
    it('should return list of available resources', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'resources/list' });

      expect(res.status).toBe(200);
      expect(res.body.result.resources).toBeDefined();
      expect(Array.isArray(res.body.result.resources)).toBe(true);
    });
  });

  describe('MCP resources/read', () => {
    it('should read a valid resource', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'resources/read',
          params: { uri: 'pega://config/fraud-rules' }
        });

      expect(res.status).toBe(200);
      expect(res.body.result.contents).toBeDefined();
      expect(res.body.result.contents[0].uri).toBe('pega://config/fraud-rules');
    });

    it('should return error for unknown resource', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({
          jsonrpc: '2.0',
          id: 1,
          method: 'resources/read',
          params: { uri: 'pega://unknown/resource' }
        });

      expect(res.status).toBe(200);
      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe(-32001);
    });
  });

  // ==========================================================================
  // Error Handling Tests
  // ==========================================================================

  describe('Error Handling', () => {
    it('should return 415 for wrong content type', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'text/plain')
        .set(AUTH_HEADER)
        .send('{}');

      expect(res.status).toBe(415);
    });

    it('should return 404 for unknown routes', async () => {
      const res = await request(app)
        .get('/unknown/path')
        .set(AUTH_HEADER);

      expect(res.status).toBe(404);
    });

    it('should include correlation ID in response', async () => {
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.headers['x-correlation-id']).toBeDefined();
    });

    it('should use provided correlation ID', async () => {
      const customId = 'custom-correlation-id-123';
      const res = await request(app)
        .post('/mcp')
        .set('Content-Type', 'application/json')
        .set('X-Correlation-ID', customId)
        .set(AUTH_HEADER)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

      expect(res.headers['x-correlation-id']).toBe(customId);
    });
  });
});
