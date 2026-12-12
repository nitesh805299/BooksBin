/**
 * Test database taiyaar karta hai (npm test se pehle apne aap chalta hai):
 *   1. `booksbin_test` database na ho to banata hai
 *   2. Us par saari migrations lagata hai
 */
import { ADMIN_DATABASE_URL, TEST_DATABASE_URL } from "./env";
import { execSync } from "node:child_process";
import { Client } from "pg";

async function main() {
  const client = new Client({ connectionString: ADMIN_DATABASE_URL });
  await client.connect();
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = 'booksbin_test'");
  if (existing.rowCount === 0) {
    await client.query("CREATE DATABASE booksbin_test");
    console.log("Created database booksbin_test");
  }
  await client.end();

  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
