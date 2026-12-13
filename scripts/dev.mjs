import { spawn } from 'node:child_process';

const signaling = spawn(process.execPath, ['./scripts/signaling-server.mjs'], {
  stdio: 'inherit',
  env: { ...process.env },
});

const nextDev = spawn(
  process.execPath,
  ['./node_modules/next/dist/bin/next', 'dev', '--turbopack'],
  {
    stdio: 'inherit',
    env: { ...process.env },
  }
);

function shutdown(signal) {
  if (!signaling.killed) signaling.kill(signal);
  if (!nextDev.killed) nextDev.kill(signal);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

nextDev.on('exit', (code) => {
  if (!signaling.killed) signaling.kill('SIGTERM');
  process.exit(code ?? 0);
});
