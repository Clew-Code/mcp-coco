#!/usr/bin/env node
/**
 * MCP CoCo CLI — command-line entry point
 *
 * Usage:
 *   mcp-coco                    # stdio MCP server
 *   mcp-coco --daemon           # start background daemon
 *   mcp-coco --health           # one-shot health check
 *   mcp-coco --help             # show help
 */
const path = require('path');

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
MCP CoCo — MCP Bridge: OpenClaw ↔ Hermes Agent

Usage:
  mcp-coco                    Run as stdio MCP server (for mcporter)
  mcp-coco --daemon           Start background daemon
  mcp-coco --health           Quick health check (exit 0 = ok)
  mcp-coco --help             Show this help

Examples:
  # Run as stdio server (connect via mcporter):
  mcporter add coco --stdio "node path/to/index.js"

  # Start as background daemon:
  mcp-coco --daemon

  # Call from OpenClaw:
  mcporter call coco.ask_hermes prompt="Hello Hermes"

  # Check health:
  mcp-coco --health
`);
  process.exit(0);
}

require(path.join(__dirname, '..', 'index.js'));
