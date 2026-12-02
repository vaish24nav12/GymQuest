#!/usr/bin/env node
/**
 * Apply the GymQuest schema to Supabase via the Management API.
 * Requires SUPABASE_ACCESS_TOKEN (a Personal Access Token, not an API key):
 *   https://supabase.com/dashboard/account/tokens
 *
 * Usage: SUPABASE_ACCESS_TOKEN=sbpat_... node scripts/apply-schema.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(resolve(root, ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => l.split(/=(.*)/s).slice(0, 2)),
);

const token = process.env.SUPABASE_ACCESS_TOKEN;
const projectRef = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
const migrationsDir = resolve(root, "supabase/migrations");
const migrationFiles = readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort();
// schema.sql first, then migrations in filename order. Every file is idempotent.
const sql = [
  readFileSync(resolve(root, "supabase/schema.sql"), "utf8"),
  ...migrationFiles.map((name) => readFileSync(resolve(migrationsDir, name), "utf8")),
].join("\n\n");
console.log(`Applying schema.sql + ${migrationFiles.length} migration(s): ${migrationFiles.join(", ")}`);

if (!token) {
  console.error("Missing SUPABASE_ACCESS_TOKEN. Create a PAT at https://supabase.com/dashboard/account/tokens");
  process.exit(1);
}

async function api(path, options = {}) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path}: ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

console.log(`Applying schema to Supabase project ${projectRef}…`);
const result = await api("/database/query", { method: "POST", body: JSON.stringify({ query: sql }) });
console.log("SQL applied:", JSON.stringify(result).slice(0, 400));

// Verify through PostgREST using the secret key from .env.local.
const key = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
const tables = ["levels", "users", "quests", "user_quests", "xp_transactions", "achievements", "subscriptions"];
for (const table of tables) {
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?select=*&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  console.log(`${table}: ${r.status === 200 ? "OK" : `FAILED (${r.status})`}`);
}
