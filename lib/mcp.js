/**
 * MCP Protocol Handler — JSON-RPC 2.0 over stdio
 */
const readline = require('readline');
const { HermesBridge } = require('./hermes');

class MCPServer {
  constructor() {
    this.bridge = new HermesBridge();
    this.tools = [
      {
        name: 'ask_hermes',
        description: 'Send a prompt to Hermes Agent and get its response. Supports multi-turn via session_key.',
        inputSchema: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'The prompt/message to send' },
            session_key: { type: 'string', description: 'Previous session key to continue (optional)' },
          },
          required: ['prompt'],
        },
      },
      {
        name: 'hermes_send',
        description: 'Send a message through Hermes to a chat platform (Telegram, Discord, etc.)',
        inputSchema: {
          type: 'object',
          properties: {
            target: { type: 'string', description: 'Target platform:chat_id (e.g. telegram:6616375428)' },
            message: { type: 'string', description: 'Message text to send' },
          },
          required: ['target', 'message'],
        },
      },
      {
        name: 'hermes_channels',
        description: 'List available Hermes messaging channels/platforms',
        inputSchema: {
          type: 'object',
          properties: {
            platform: { type: 'string', description: 'Optional platform filter (telegram, discord, etc.)' },
          },
        },
      },
      {
        name: 'coco_health',
        description: 'Check MCP CoCo bridge and Hermes Agent health status',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
    ];
  }

  async handleRequest(msg) {
    const method = msg.method;
    const id = msg.id;
    const params = msg.params || {};

    switch (method) {
      case 'initialize':
        return this._respond(id, {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'mcp-coco', version: '1.0.0' },
        });

      case 'notifications/initialized':
        return null; // no response for notifications

      case 'tools/list':
        return this._respond(id, { tools: this.tools });

      case 'tools/call': {
        const toolName = params.name || '';
        const args = params.arguments || {};
        return await this._handleToolCall(id, toolName, args);
      }

      case 'shutdown':
        return this._respond(id, null);

      case 'ping':
        return this._respond(id, { status: 'ok' });

      default:
        return this._error(id, -32601, `Method not found: ${method}`);
    }
  }

  async _handleToolCall(id, tool, args) {
    try {
      let result;

      switch (tool) {
        case 'ask_hermes': {
          const prompt = args.prompt || '';
          const sessionKey = args.session_key || '';
          result = await this.bridge.askHermes(prompt, sessionKey);
          break;
        }
        case 'hermes_send': {
          result = await this.bridge.sendMessage(args.target, args.message);
          break;
        }
        case 'hermes_channels': {
          result = await this.bridge.listChannels(args.platform);
          break;
        }
        case 'coco_health': {
          result = await this.bridge.healthCheck();
          break;
        }
        default:
          return this._error(id, -32601, `Tool not found: ${tool}`);
      }

      return this._respond(id, {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        isError: false,
      });
    } catch (err) {
      return this._respond(id, {
        content: [{ type: 'text', text: `Error: ${err.message}` }],
        isError: true,
      });
    }
  }

  _respond(id, result) {
    return { jsonrpc: '2.0', id, result };
  }

  _error(id, code, message) {
    return { jsonrpc: '2.0', id, error: { code, message } };
  }
}

async function runStdio() {
  const server = new MCPServer();
  const rl = readline.createInterface({ input: process.stdin });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const msg = JSON.parse(trimmed);
      const resp = await server.handleRequest(msg);
      if (resp) {
        process.stdout.write(JSON.stringify(resp) + '\n');
      }
    } catch (err) {
      const errorResp = {
        jsonrpc: '2.0',
        error: { code: -32700, message: `Parse error: ${err.message}` },
      };
      process.stdout.write(JSON.stringify(errorResp) + '\n');
    }
  }
}

module.exports = { MCPServer, runStdio };
