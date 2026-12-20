import "dotenv/config";
import { defineConfig } from "prisma/config";

// `prisma generate` (run on install) doesn't need a database, so a missing
// DATABASE_URL must not fail the install. Migrations still need it set.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
