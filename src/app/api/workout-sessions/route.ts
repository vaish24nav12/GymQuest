import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const setSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  exerciseId: z.string().min(1).max(120),
  exerciseName: z.string().min(1).max(120).optional(),
  setNumber: z.number().int().min(1).max(100),
  reps: z.number().int().min(0).max(1000),
  weight: z.number().min(0).max(10000),
  unit: z.enum(["kg", "lb"]).optional(),
  restSeconds: z.number().int().min(0).max(3600).optional(),
  completedAt: z.string().datetime().optional(),
});

const sessionSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  clientId: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(120),
  sets: z.array(setSchema).max(500).default([]),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  source: z.enum(["timer", "manual", "integration"]).default("manual"),
  note: z.string().max(500).optional(),
});

const MAX_PAGE = 500;

function pageParams(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(MAX_PAGE, Math.max(1, Number(searchParams.get("limit")) || 200));
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);
  return { limit, offset };
}

function asSets(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** List workout sessions for the authenticated user, newest first, paginated. */
export async function GET(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ sessions: [], nextOffset: null, demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const { limit, offset } = pageParams(request);
  const { data, error } = await admin
    .from("activity_sessions")
    .select("*")
    .eq("user_id", user.id)
    .eq("type_id", "strength-learning")
    .order("started_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });

  const sessions = data ?? [];
  const nextOffset = sessions.length === limit ? offset + limit : null;
  return NextResponse.json({ sessions, nextOffset });
}

/** Create or extend a workout session. Idempotent by clientId. */
export async function POST(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const parsed = sessionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const input = parsed.data;
  const clientId = input.clientId ?? input.id ?? null;
  const startedAt = input.startedAt ?? new Date().toISOString();
  const endedAt = input.endedAt ?? startedAt;

  if (clientId) {
    const { data: existing, error: readError } = await admin
      .from("activity_sessions")
      .select("id, sets")
      .eq("user_id", user.id)
      .eq("client_id", clientId)
      .maybeSingle();
    if (readError) return NextResponse.json({ error: "READ_FAILED", detail: readError.message }, { status: 500 });
    if (existing) {
      // A retry may arrive with more sets than the first write. Union by set id.
      const before = asSets(existing.sets);
      const incoming = input.sets as unknown[];
      const seen = new Set(
        before
          .filter((set): set is Record<string, unknown> => typeof set === "object" && set !== null)
          .map((set) => String(set.id ?? "")),
      );
      const added = incoming.filter((set) => {
        if (typeof set !== "object" || set === null) return false;
        const id = String((set as Record<string, unknown>).id ?? "");
        return !id || !seen.has(id);
      });
      if (added.length > 0) {
        const { error } = await admin
          .from("activity_sessions")
          .update({
            sets: [...before, ...added],
            ended_at: endedAt,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .eq("user_id", user.id);
        if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
        return NextResponse.json({ ok: true, id: existing.id, clientId, extended: true });
      }
      return NextResponse.json({ ok: true, id: existing.id, clientId, duplicate: true });
    }
  } else {
    // Legacy clients without a client id: fall back to title + start time.
    const { data: existing } = await admin
      .from("activity_sessions")
      .select("id")
      .eq("user_id", user.id)
      .eq("title", input.title)
      .eq("started_at", startedAt)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, id: existing.id, duplicate: true });
  }

  const duration = Math.max(0, Math.min(10800, Math.round((new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000) || 0));
  const { data, error } = await admin
    .from("activity_sessions")
    .insert({
      user_id: user.id,
      type_id: "strength-learning",
      title: input.title,
      duration_seconds: duration,
      started_at: startedAt,
      ended_at: endedAt,
      source: input.source,
      note: input.note ?? null,
      sets: input.sets,
      client_id: clientId,
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, clientId });
}
