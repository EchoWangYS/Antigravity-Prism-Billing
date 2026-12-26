// Antigravity-Prism-Billing — Native WeChat-style Screenshot Daemon Service
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SNIP_DIR = path.join(__dirname, 'snip');
const SNIP_CS = path.join(SNIP_DIR, 'prism-snip.cs');
const SNIP_EXE = path.join(SNIP_DIR, 'prism-snip.exe');
const CSC_CANDIDATES = [
  'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe',
  'C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe',
];

let activeChild = null;
let activeRunId = 0;

function execFileAsync(file, args, opts = {}, onSpawn = null) {
  return new Promise((resolve, reject) => {
    const child = execFile(file, args, { windowsHide: true, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
        return;
      }
      resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
    if (typeof onSpawn === 'function') onSpawn(child);
  });
}

async function ensureSnipExe() {
  if (fs.existsSync(SNIP_EXE)) {
    try {
      const exeSt = fs.statSync(SNIP_EXE);
      const csSt = fs.existsSync(SNIP_CS) ? fs.statSync(SNIP_CS) : null;
      if (exeSt.isFile() && exeSt.size > 4096 && (!csSt || exeSt.mtimeMs >= csSt.mtimeMs)) {
        return { ok: true, exePath: SNIP_EXE };
      }
    } catch {}
  }
  if (!fs.existsSync(SNIP_CS)) {
    return { ok: false, error: 'snip_source_missing' };
  }
  const csc = CSC_CANDIDATES.find((p) => fs.existsSync(p));
  if (!csc) {
    return { ok: false, error: 'dotnet_csc_not_found' };
  }
  try {
    await execFileAsync(csc, [
      '/nologo',
      '/target:winexe',
      '/optimize+',
      `/out:${SNIP_EXE}`,
      SNIP_CS,
      '/r:System.Windows.Forms.dll',
      '/r:System.Drawing.dll',
    ], { timeout: 25000 });
    return fs.existsSync(SNIP_EXE)
      ? { ok: true, exePath: SNIP_EXE }
      : { ok: false, error: 'snip_compile_no_output' };
  } catch (err) {
    return { ok: false, error: String(err?.stdout || err?.stderr || err?.message || 'snip_compile_failed').slice(0, 260) };
  }
}

export async function runComposerScreenshot(payload = {}) {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'windows_only' };
  }
  if (activeChild) {
    try { activeChild.kill('SIGTERM'); } catch {}
    activeChild = null;
  }
  const runId = ++activeRunId;
  const tag = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const outPng = path.join(os.tmpdir(), `ag_prism_snip_${tag}.png`);
  const resFile = path.join(os.tmpdir(), `ag_prism_snip_${tag}.json`);
  const saveDir = path.join(os.homedir(), 'Pictures', 'Antigravity-Screenshots');
  try {
    const ensured = await ensureSnipExe();
    if (!ensured.ok) return ensured;
    const args = ['--out', outPng, '--save-dir', saveDir, '--result-file', resFile];
    if (payload.hideWindow === true) args.push('--hide-window');

    const { stdout } = await execFileAsync(ensured.exePath, args, { windowsHide: false, timeout: 180000 }, (ch) => {
      if (activeRunId === runId) activeChild = ch;
    });
    if (activeRunId !== runId) {
      return { ok: true, cancelled: true };
    }

    let parsed = null;
    if (fs.existsSync(resFile)) {
      parsed = JSON.parse(fs.readFileSync(resFile, 'utf8'));
    } else if (stdout && stdout.trim().startsWith('{')) {
      try { parsed = JSON.parse(stdout.trim()); } catch {}
    }
    if (!parsed) {
      return { ok: true, cancelled: true };
    }
    if (!parsed || parsed.ok === false) {
      return { ok: false, error: String(parsed?.error || 'snip_failed') };
    }
    if (parsed.cancelled) {
      return { ok: true, cancelled: true };
    }
    if (parsed.action === 'insert' && parsed.path && fs.existsSync(parsed.path)) {
      const buf = fs.readFileSync(parsed.path);
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const fileName = `screenshot_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.png`;
      return {
        ok: true,
        cancelled: false,
        action: 'insert',
        width: Number(parsed.width) || 0,
        height: Number(parsed.height) || 0,
        fileName,
        base64: buf.toString('base64'),
      };
    }
    return {
      ok: true,
      cancelled: false,
      action: String(parsed.action || 'copy'),
      width: Number(parsed.width) || 0,
      height: Number(parsed.height) || 0,
      savedPath: String(parsed.path || ''),
    };
  } catch (err) {
    if (activeRunId !== runId) return { ok: true, cancelled: true };
    const detail = String(err?.stderr || err?.stdout || err?.message || err || 'snip_exec_failed').trim();
    return { ok: false, error: detail.slice(0, 260) };
  } finally {
    if (activeRunId === runId) activeChild = null;
    try { if (fs.existsSync(outPng)) fs.unlinkSync(outPng); } catch {}
    try { if (fs.existsSync(resFile)) fs.unlinkSync(resFile); } catch {}
  }
}
