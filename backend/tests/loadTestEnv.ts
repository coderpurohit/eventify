import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

/**
 * Loads the test configuration: .env.test if it exists, otherwise the committed .env.test.example.
 * Variables that are already set (for example by CI) are never overwritten.
 */
export function loadTestEnv() {
  const root = path.resolve(__dirname, '..');
  const file = fs.existsSync(path.join(root, '.env.test')) ? '.env.test' : '.env.test.example';
  dotenv.config({ path: path.join(root, file) });
  process.env.NODE_ENV = 'test';

  // The suite deletes every row, so refuse to run against anything that does not look like a test database.
  const databaseName = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/none').pathname;
  if (!/test/i.test(databaseName)) {
    throw new Error(
      `Refusing to run tests: DATABASE_URL points at "${databaseName}". The database name must contain "test".`,
    );
  }
}
