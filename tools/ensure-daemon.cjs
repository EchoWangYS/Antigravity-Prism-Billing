'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readPidFromLockFile } = require('../cdp.js');
const { spawnBreakawayNodeProcess, isPidAlive } = require('../src/platform/process-probe.cjs');

const targetDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'obsidian-prism');
const daemonEntry = path.join(targetDir, 'sidecars', 'daemon', 'main.mjs');

const pidFile = path.join(targetDir, '.daemon.pid');
const existingPid = readPidFromLockFile(pidFile);
if (existingPid && isPidAlive(existingPid)) {
  console.log(`Prism Billing daemon already alive (PID ${existingPid})`);
  process.exit(0);
}

if (!fs.existsSync(daemonEntry)) {
  console.log('Prism Billing plugin not deployed yet');
  process.exit(0);
}

const res = spawnBreakawayNodeProcess(process.execPath, [daemonEntry], { cwd: targetDir });
console.log(`Spawned Prism Billing daemon (PID ${res?.pid || 'unknown'})`);
