# MCP CoCo — AGENTS.md

## Identity

MCP CoCo is a bridge agent that connects OpenClaw and Hermes Agent. It lives in the workspace at `mcp-coco/`.

## Files

| File | Purpose |
|------|---------|
| `index.js` | Entry point — stdio server or daemon |
| `lib/mcp.js` | MCP protocol handler + tool definitions |
| `lib/hermes.js` | Hermes Agent CLI integration |
| `lib/daemon.js` | Background process + health management |
| `bin/cli.js` | CLI entry point (`mcp-coco` command) |
| `scripts/install.ps1` | Windows Scheduled Task installer |
| `README.md` | User-facing docs |

## Tools Provided

- **`ask_hermes`** — Talk to Hermes. Supports multi-turn via `session_key`.
- **`hermes_send`** — Send messages through Hermes to chat platforms.
- **`hermes_channels`** — List available Hermes channels.
- **`coco_health`** — Check bridge + Hermes health.

## Operational Notes

- Daemon mode writes PID to `.coco-daemon.pid`
- Hermes session keys stored in `.sessions/` directory
- Logs go to `coco-daemon.log` in daemon mode
- Daemon auto-starts Hermes MCP backend (`hermes mcp serve --accept-hooks`)

## Related

- [MCP CoCo README](./README.md)
- [MCP Protocol Spec](https://modelcontextprotocol.io)
- [Hermes Agent](https://github.com/NousResearch/hermes-agent)
