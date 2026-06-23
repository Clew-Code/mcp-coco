#!/usr/bin/env node
/**
 * MCP CoCo — MCP Bridge: OpenClaw ↔ Hermes Agent
 *
 * A stable MCP stdio server that connects OpenClaw (via mcporter)
 * to Hermes Agent. Runs as foreground stdio or background daemon.
 *
 * Usage:
 *   node index.js              # stdio MCP server (for mcporter)
 *   node index.js --daemon     # background daemon
 *   node index.js --health     # one-shot health check
 */

const { runStdio } = require('./lib/mcp');
const { Daemon } = require('./lib/daemon');

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--daemon')) {
    const daemon = new Daemon();
    await daemon.start();
    return;
  }

  if (args.includes('--health')) {
    const daemon = new Daemon();
    const ok = await daemon.healthCheck();
    process.exit(ok ? 0 : 1);
  }

  // Default: stdio MCP server
  await runStdio();
}

main().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
