#!/usr/bin/env node
/** Seed the Supabase database with GymQuest's demo catalogue. Safe to re-run. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const env = Object.fromEntries(
  readFileSync(resolve(root, ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => l.split(/=(.*)/s).slice(0, 2)),
);

// Load the TypeScript demo catalogue without a build step.
const source = readFileSync(resolve(root, "src/lib/demo-data.ts"), "utf8");
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleExports = {};
new Function("require", "exports", js)((name) => {
  if (name === "./game") return { dateKey: () => new Date().toISOString().slice(0, 10) };
  return {};
}, moduleExports);

const { DEMO_QUESTS, DEMO_ACHIEVEMENTS, DEMO_COSMETICS, DEMO_EXERCISES } = moduleExports;
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const deterministicUuid = (value) => {
  const hex = createHash("sha256").update(value).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

async function upsert(table, rows, onConflict) {
  const { error } = await supabase.from(table).upsert(rows, { onConflict });
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`${table}: ${rows.length} rows`);
}

await upsert(
  "quest_categories",
  ["daily", "weekly", "learning", "movement", "wellness", "exploration", "community"].map((id) => ({ id, name: id })),
  "id",
);
await upsert(
  "activity_types",
  ["walk", "mobility", "strength-learning", "cardio-learning", "flexibility", "balance", "recovery", "wellness", "learning"].map((id) => ({ id, name: id })),
  "id",
);

await upsert(
  "quests",
  DEMO_QUESTS.map((q) => ({
    id: deterministicUuid(q.id),
    category_id: q.category,
    title: q.title,
    description: q.description,
    difficulty: q.difficulty,
    xp_reward: Math.min(60, q.xpReward),
    duration_minutes: q.durationMinutes,
    icon: q.icon,
    instructions: q.instructions,
    safety_note: q.safetyNote ?? null,
    schedule: q.schedule,
    cooldown_hours: q.cooldownHours ?? null,
    tags: q.tags,
    active: true,
  })),
  "id",
);

await upsert(
  "activities",
  DEMO_EXERCISES.map((e) => ({
    type_id: e.category.toLowerCase().replace(/\s+/g, "-").replace("strength-learning", "strength-learning"),
    name: e.name,
    description: e.description,
    instructions: e.instructions,
    equipment: e.equipment,
    modifications: e.modifications,
    safety: e.safety,
    tip: e.tip,
    difficulty: e.difficulty,
  })).map((row) => ({
    ...row,
    type_id: ["walk", "mobility", "strength-learning", "cardio-learning", "flexibility", "balance", "recovery", "wellness", "learning"].includes(row.type_id)
      ? row.type_id
      : "learning",
  })),
  "id",
).catch((error) => console.warn(`activities skipped: ${error.message}`));

await upsert(
  "achievements",
  DEMO_ACHIEVEMENTS.map((a) => ({
    id: a.id,
    name: a.name,
    description: a.description,
    icon: a.icon,
    rarity: a.rarity,
    reward_xp: Math.min(60, a.rewardXp),
    criteria: a.criteria,
  })),
  "id",
);

await upsert(
  "cosmetics",
  DEMO_COSMETICS.map((c) => ({
    id: c.id,
    kind: c.kind,
    name: c.name,
    color: c.color,
    icon: c.icon,
    unlock: c.unlock,
    premium: c.premium,
  })),
  "id",
);

console.log("Catalogue seeded. Re-run at any time to update.");
