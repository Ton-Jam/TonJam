import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const rootDir = process.cwd();
const outfile = path.join(rootDir, 'dist', 'server.cjs');
const serverSources = [
  'server.ts',
  'src/middleware/authMiddleware.ts',
  'src/lib/firebase-admin.ts',
  'src/lib/tonConfig.ts',
  'src/lib/fees.ts',
  'src/lib/serverSecurity.ts',
];

function needsRebuild() {
  if (!fs.existsSync(outfile)) return true;
  const outMtime = fs.statSync(outfile).mtimeMs;
  for (const rel of serverSources) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full) && fs.statSync(full).mtimeMs > outMtime) {
      return true;
    }
  }
  return false;
}

if (needsRebuild()) {
  const esbuildBin = path.join(rootDir, 'node_modules', '.bin', 'esbuild');
  execFileSync(
    esbuildBin,
    [
      'server.ts',
      '--bundle',
      '--platform=node',
      '--format=cjs',
      '--packages=external',
      '--sourcemap',
      '--outfile=dist/server.cjs',
    ],
    { cwd: rootDir, stdio: 'inherit' }
  );
}

const require = createRequire(import.meta.url);
require(outfile);
