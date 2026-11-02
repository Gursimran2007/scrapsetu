/**
 * Applies supabase/migrations/*.sql in filename order against the project's
 * Postgres. Usage:
 *   SUPABASE_DB_PASSWORD=... pnpm tsx scripts/run-migrations.ts
 * Tracks applied files in public._migrations so re-runs are safe.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const PROJECT_REF = "gkoiiynxwldbupgcdeaq";
const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error("Set SUPABASE_DB_PASSWORD");
  process.exit(1);
}

/** Try direct connection first, then Supavisor session poolers (IPv4). */
const CANDIDATE_URLS = [
  `postgresql://postgres:${encodeURIComponent(password)}@db.${PROJECT_REF}.supabase.co:5432/postgres`,
  ...["ap-south-1", "ap-southeast-1", "us-east-1", "eu-central-1"].map(
    (region) =>
      `postgresql://postgres.${PROJECT_REF}:${encodeURIComponent(password)}@aws-0-${region}.pooler.supabase.com:5432/postgres`
  ),
];

async function connect(): Promise<Client> {
  let lastError: unknown;
  for (const url of CANDIDATE_URLS) {
    const client = new Client({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 8000,
    });
    try {
      await client.connect();
      console.log(`connected via ${new URL(url).hostname}`);
      return client;
    } catch (error) {
      lastError = error;
      await client.end().catch(() => {});
    }
  }
  throw lastError;
}

async function main() {
  const client = await connect();
  try {
    await client.query(
      `create table if not exists public._migrations (
         name text primary key, applied_at timestamptz not null default now()
       )`
    );
    const { rows } = await client.query<{ name: string }>(
      "select name from public._migrations"
    );
    const applied = new Set(rows.map((r) => r.name));

    const dir = join(import.meta.dirname, "..", "supabase", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`↷ ${file} (already applied)`);
        continue;
      }
      const sql = readFileSync(join(dir, file), "utf8");
      try {
        await client.query("begin");
        await client.query(sql);
        await client.query("insert into public._migrations (name) values ($1)", [file]);
        await client.query("commit");
        console.log(`✓ ${file}`);
      } catch (error) {
        await client.query("rollback");
        throw new Error(`${file}: ${error instanceof Error ? error.message : error}`);
      }
    }
    console.log("All migrations applied.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
