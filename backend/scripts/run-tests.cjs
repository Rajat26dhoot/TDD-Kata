const path = require('node:path');
const { config } = require('dotenv');
config({ path: path.join(__dirname, '..', '.env.test') });
if (!process.env.DATABASE_URL) {
  console.error('Copy .env.test.example to .env.test before running tests.');
  process.exit(1);
}
process.env.JWT_SECRET ||= 'test-only-random-secret-change-before-deployment';
require('jest').run(['--runInBand', ...process.argv.slice(2)]);
