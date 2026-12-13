const path = require('node:path');
const { config } = require('dotenv');
const { execFileSync } = require('node:child_process');

config({ path: path.join(__dirname, '..', '.env.test') });
if (!process.env.DATABASE_URL) {
  console.error('Copy .env.test.example to .env.test before running tests.');
  process.exit(1);
}
execFileSync(process.execPath, [path.join(__dirname, '..', '..', 'node_modules', 'prisma', 'build', 'index.js'), 'db', 'push', '--schema', path.join(__dirname, '..', 'prisma', 'schema.prisma'), '--skip-generate'], { stdio: 'inherit', env: process.env });
