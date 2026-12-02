import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const tscBin = path.resolve(root, '..', '..', 'sites', 'courtbracket', 'node_modules', '.bin', 'tsc');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

// 1. Emit ESM + .d.ts
execFileSync(
  tscBin,
  [
    path.join(root, 'src', 'index.ts'),
    '--target', 'ES2022',
    '--module', 'ES2022',
    '--moduleResolution', 'bundler',
    '--declaration',
    '--strict',
    '--outDir', distDir,
  ],
  { stdio: 'inherit' }
);
fs.renameSync(path.join(distDir, 'index.js'), path.join(distDir, 'index.mjs'));

// 2. Emit CJS
const cjsTmp = path.join(distDir, '_cjs');
execFileSync(
  tscBin,
  [
    path.join(root, 'src', 'index.ts'),
    '--target', 'ES2022',
    '--module', 'CommonJS',
    '--strict',
    '--outDir', cjsTmp,
  ],
  { stdio: 'inherit' }
);
fs.renameSync(path.join(cjsTmp, 'index.js'), path.join(distDir, 'index.cjs'));
fs.rmSync(cjsTmp, { recursive: true, force: true });

console.log('✅ Built dist/index.mjs, dist/index.cjs, and dist/index.d.ts');
