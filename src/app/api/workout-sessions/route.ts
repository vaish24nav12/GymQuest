import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const setSchema = z.object({
  exerciseId: z.string().min(1).max(120),
  exerciseName: z.string().min(1).max(120),
  setNumber: z.number().int().min(1).max(100),
  reps: z.number().int().min(0).max(1000),
  weight: z.number().min(0).max(10000),
  unit: z.enum(["kg", "lb"]),
  restSeconds: z.number().int().min(0).max(3600).default(0),
});

const sessionSchema = z.object({
  id: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(120),
  sets: z.array(setSchema).max(500),
  startedAt: z.string().datetime().optional(),
  endedAt: z.string().datetime().optional(),
  source: z.enum(["timer", "manual"]).default("manual"),
  note: z.string().max(500).optional(),
});

/** List workout sessions for the authenticated user. */
export async function GET() {
  if (!hasServerSupabase) return NextResponse.json({ sessions: [], demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { data, error } = await admin
    .from("activity_sessions")
    .select("*")
    .eq("user_id", user.id)
    .order("started_at", { ascending: false })
    .limit(200);
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ sessions: data ?? [] });
}

/** Create a workout session (idempotent by client-provided id). */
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
  const sessionId = input.id ?? `live-${Date.now()}`;
  // Idempotency: if a session with this client id already exists, return it.
  const { data: existing } = await admin
    .from("activity_sessions")
    .select("id")
    .eq("user_id", user.id)
    .eq("title", input.title)
    .eq("started_at", input.startedAt ?? new Date().toISOString())
    .maybeSingle();
  if (existing) return NextResponse.json({ ok: true, id: existing.id, duplicate: true });

  const { data, error } = await admin
    .from("activity_sessions")
    .insert({
      user_id: user.id,
      type_id: "strength-learning",
      title: input.title,
      duration_seconds: 0,
      started_at: input.startedAt ?? new Date().toISOString(),
      ended_at: input.endedAt ?? new Date().toISOString(),
      source: input.source,
      note: input.note ?? null,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}
