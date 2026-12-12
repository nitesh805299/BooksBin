/**
 * Prisma CLI configuration.
 *
 * `npx prisma migrate dev`, `npx prisma generate`, `npx prisma db seed` jaise
 * commands is file ko padhte hain: schema kahan hai, migrations kahan hain,
 * aur kis database se connect karna hai.
 */
import { defineConfig } from "prisma/config";

// DATABASE_URL ko ".env" se load karo (Node.js ka built-in loader).
try {
  process.loadEnvFile();
} catch {
  // .env nahi mili — tab DATABASE_URL system environment se aana chahiye.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
