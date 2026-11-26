// Enzonic Node.js entry point for FreeLLMAPI.
// The repository stores TypeScript/Vite source; build outputs are generated
// during the first boot and kept on the server's persistent filesystem.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync, spawn } = require('node:child_process');

const root = __dirname;
const serverEntry = path.join(root, 'server', 'dist', 'index.js');
const dashboardIndex = path.join(root, 'client', 'dist', 'index.html');

function runWorkspaceBuild(workspace) {
  console.log('[launcher] Building ' + workspace + '...');
  const result = spawnSync(
    'npm',
    ['run', 'build', '-w', workspace],
    {
      cwd: root,
      env: process.env,
      stdio: 'inherit',
    },
  );

  if (result.error) {
    console.error('[launcher] Could not start npm:', result.error.message);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error('[launcher] Build failed for workspace:', workspace);
    process.exit(result.status ?? 1);
  }
}

// Build only when the generated output is absent. This avoids rebuilding on
// every restart; delete server/dist and client/dist before a deliberate rebuild.
if (!fs.existsSync(serverEntry) || !fs.existsSync(dashboardIndex)) {
  runWorkspaceBuild('server');
  runWorkspaceBuild('client');
}

if (!fs.existsSync(serverEntry) || !fs.existsSync(dashboardIndex)) {
  console.error('[launcher] Build completed without producing the expected files.');
  process.exit(1);
}

console.log('[launcher] Starting FreeLLMAPI...');
const server = spawn(process.execPath, [serverEntry], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
});

server.once('error', (error) => {
  console.error('[launcher] Could not start FreeLLMAPI:', error.message);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    if (!server.killed) server.kill(signal);
  });
}

server.once('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
