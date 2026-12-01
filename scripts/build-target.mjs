import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const target = process.argv[2] || 'web';
const validTargets = new Set(['web', 'desktop', 'mobile']);

if (!validTargets.has(target)) {
  console.error(`Invalid build target "${target}". Expected one of: web, desktop, mobile.`);
  process.exit(1);
}

const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
const result = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: ROOT,
  stdio: 'inherit',
  env: {
    ...process.env,
    BUILD_TARGET: target
  }
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
