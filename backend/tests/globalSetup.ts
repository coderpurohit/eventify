import { execSync } from 'child_process';
import { loadTestEnv } from './loadTestEnv';

/** Runs once before all tests: brings the test database schema up to date with the real migrations. */
export default async function globalSetup() {
  loadTestEnv();
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
}
