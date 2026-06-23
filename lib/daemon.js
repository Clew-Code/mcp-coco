/**
 * Daemon Manager — run MCP CoCo as a background process
 * with healthcheck, PID tracking, and auto-recovery for Hermes backend.
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const PID_FILE = path.join(__dirname, '..', '.coco-daemon.pid');
const LOG_FILE = path.join(__dirname, '..', 'coco-daemon.log');
const HERMES_MCP_PID = path.join(__dirname, '..', '.hermes-mcp.pid');

class Daemon {
  /**
   * Start the MCP CoCo daemon in background.
   * Returns immediately; the child process runs independently.
   */
  async start() {
    // Check if already running
    if (fs.existsSync(PID_FILE)) {
      const existingPid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim());
      try {
        process.kill(existingPid, 0);
        console.error(`MCP CoCo already running (PID: ${existingPid})`);
        process.exit(0);
        return;
      } catch {
        // Stale PID file, remove it
        fs.unlinkSync(PID_FILE);
      }
    }

    // Fork ourselves as daemon
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'index.js')], {
      detached: true,
      stdio: ['ignore', fs.openSync(LOG_FILE, 'a'), fs.openSync(LOG_FILE, 'a')],
      env: { ...process.env, MCP_COCO_DAEMON: '1' },
    });

    child.unref();

    // Write PID
    fs.writeFileSync(PID_FILE, String(child.pid), 'utf-8');

    console.log(`MCP CoCo daemon started (PID: ${child.pid})`);
    console.log(`Log: ${LOG_FILE}`);

    // Also start Hermes MCP backend
    await this._startHermesMCP();

    process.exit(0);
  }

  /**
   * Start Hermes MCP serve as a subprocess of the daemon.
   */
  async _startHermesMCP() {
    if (fs.existsSync(HERMES_MCP_PID)) {
      try {
        const pid = parseInt(fs.readFileSync(HERMES_MCP_PID, 'utf-8').trim());
        process.kill(pid, 0);
        return; // already running
      } catch {
        fs.unlinkSync(HERMES_MCP_PID);
      }
    }

    const logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });
    const child = spawn('hermes', ['mcp', 'serve', '--accept-hooks'], {
      detached: true,
      stdio: ['ignore', logStream, logStream],
    });

    child.unref();
    fs.writeFileSync(HERMES_MCP_PID, String(child.pid), 'utf-8');
  }

  /**
   * Quick health check — used by --health flag and mcporter probe.
   */
  async healthCheck() {
    // Check if daemon PID is alive
    if (!fs.existsSync(PID_FILE)) {
      return false;
    }
    try {
      const pid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim());
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }
}

module.exports = { Daemon };
