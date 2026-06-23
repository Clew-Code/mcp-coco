/**
 * Hermes Integration — bridges to Hermes Agent via CLI
 * 
 * Uses cmd.exe /c wrapper on Windows to provide a real console
 * for prompt_toolkit (required by hermes chat).
 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const HERMES_SESSION_DIR = path.join(__dirname, '..', '.sessions');

class HermesBridge {
  constructor() {
    if (!fs.existsSync(HERMES_SESSION_DIR)) {
      fs.mkdirSync(HERMES_SESSION_DIR, { recursive: true });
    }
  }

  /**
   * Send a prompt to Hermes Agent and get the response.
   * Supports multi-turn via session_key.
   */
  async askHermes(prompt, sessionKey = '') {
    const cmd = this._buildChatCommand(prompt, sessionKey);
    const result = this._run(cmd);

    const clean = this._cleanOutput(result.stdout);

    // Parse session key
    let newSessionKey = '';
    const sessionMatch = clean.match(/session_id:\s*(\S+)/);
    if (sessionMatch) {
      newSessionKey = sessionMatch[1].trim();
      if (newSessionKey) {
        fs.writeFileSync(
          path.join(HERMES_SESSION_DIR, newSessionKey),
          new Date().toISOString(),
          'utf-8'
        );
      }
    }

    // Extract just the response
    const response = this._extractResponse(result.stdout);

    return {
      response,
      session_key: newSessionKey,
      had_session: !!sessionKey,
    };
  }

  /**
   * Send a message through Hermes to a chat platform.
   */
  async sendMessage(target, message) {
    try {
      const result = this._run(`hermes send --to "${target}" "${this._escape(message)}"`);
      return { success: true, output: (result.stdout || '').trim() };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * List available Hermes messaging channels.
   */
  async listChannels(platform = '') {
    try {
      const args = platform ? `send --list ${platform}` : 'send --list';
      const result = this._run(`hermes ${args}`);
      return { channels: (result.stdout || '').trim() };
    } catch (err) {
      return { error: err.message };
    }
  }

  /**
   * Full health check: Hermes gateway + CLI availability.
   */
  async healthCheck() {
    const checks = {};

    try {
      const result = this._run('hermes --version');
      checks.cli = { ok: true, version: (result.stdout || '').trim() };
    } catch (err) {
      checks.cli = { ok: false, error: err.message };
    }

    try {
      const result = this._run('hermes gateway status');
      const out = (result.stdout || '') + (result.stderr || '');
      checks.gateway = { ok: out.includes('Running'), status: out.trim() };
    } catch (err) {
      checks.gateway = { ok: false, error: err.message };
    }

    checks.timestamp = new Date().toISOString();
    checks.all_ok = checks.cli.ok && checks.gateway.ok;
    return checks;
  }

  _buildChatCommand(prompt, sessionKey) {
    let cmd = `hermes chat -q "${this._escape(prompt)}" --quiet --source tool`;
    if (sessionKey) {
      const resumePath = path.join(HERMES_SESSION_DIR, sessionKey);
      if (fs.existsSync(resumePath)) {
        cmd += ` --resume ${sessionKey}`;
      }
    }
    return cmd;
  }

  _run(cmd) {
    // 2>&1: merge stderr into stdout (session_id is on stderr)
    const wrapped = `cmd.exe /c ${cmd} 2>&1`;
    try {
      const stdout = execSync(wrapped, {
        encoding: 'utf-8',
        timeout: 180000,
        windowsHide: true,
        maxBuffer: 10 * 1024 * 1024,
      });
      return { stdout, stderr: '' };
    } catch (e) {
      const stdout = e.stdout ? e.stdout.toString() : '';
      const stderr = e.stderr ? e.stderr.toString() : '';
      if (!stdout || stdout.trim().length < 2) throw e;
      return { stdout, stderr };
    }
  }

  _escape(str) {
    return str.replace(/"/g, '\\"').replace(/\n/g, '\\n');
  }

  _cleanOutput(text) {
    return text ? text.replace(/\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, '') : '';
  }

  _extractResponse(text) {
    const clean = this._cleanOutput(text || '');
    const lines = clean.split('\n');
    const result = [];

    for (const line of lines) {
      const s = line.trim();
      if (!s) continue;
      if (s.startsWith('Query:') || s.startsWith('Resume') || s.startsWith('session_id:')) continue;
      if (s.includes('Normalized model') || s.includes('Initializing') || s.includes('Initialising')) continue;
      if (s.includes('opencode') || s.includes('deepseek')) continue;
      if (s.startsWith('⚠')) continue;
      result.push(s);
    }

    return result.join('\n').trim();
  }
}

module.exports = { HermesBridge };
