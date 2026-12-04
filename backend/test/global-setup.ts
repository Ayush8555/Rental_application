import { execSync } from 'node:child_process';

export default function setup() {
  // No password in code: set TEST_DATABASE_URL in your shell if your local role has one.
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://rentnook@localhost:5432/rentnook_test';
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url, MIGRATION_DATABASE_URL: url }, stdio: 'ignore' });
}
