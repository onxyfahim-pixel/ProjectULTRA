import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const testsDir = path.join(process.cwd(), 'tests');
const testFiles = fs
  .readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.ts'))
  .sort()
  .map((f) => path.join('tests', f));

const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'test',
  ERP_SKIP_MYSQL_INIT: 'true',
};

const result = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['tsx', '--test', ...testFiles],
  { stdio: 'inherit', env, shell: process.platform === 'win32' }
);

process.exit(result.status ?? 1);
