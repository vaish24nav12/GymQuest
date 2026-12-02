import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const historySchema = z.object({
  clientId: z.string().min(1).max(120).optional(),
  exerciseId: z.string().min(1).max(120),
  sessionId: z.string().max(120).optional(),
  sets: z.number().int().min(0).max(1000).default(1),
  reps: z.number().int().min(0).max(1000),
  weight: z.number().min(0).max(10000),
  unit: z.enum(["kg", "lb"]).default("kg"),
  performedAt: z.string().datetime().optional(),
  note: z.string().max(500).optional(),
});

const MAX_PAGE = 500;

function pageParams(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(MAX_PAGE, Math.max(1, Number(searchParams.get("limit")) || 200));
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0);
  const since = searchParams.get("since");
  const exerciseId = searchParams.get("exerciseId");
  return { limit, offset, since, exerciseId };
}

/** List exercise history for the authenticated user, newest first, paginated. */
export async function GET(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ history: [], nextOffset: null, demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const { limit, offset, since, exerciseId } = pageParams(request);
  let q = admin
    .from("exercise_history")
    .select("*")
    .eq("user_id", user.id)
    .order("performed_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (exerciseId) q = q.eq("exercise_id", exerciseId);
  if (since) q = q.gt("performed_at", since);

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  const history = data ?? [];
  return NextResponse.json({
    history,
    nextOffset: history.length === limit ? offset + limit : null,
  });
}

/** Record an exercise history entry. Idempotent by clientId. */
export async function POST(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const parsed = historySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const input = parsed.data;

  if (input.clientId) {
    const { data: existing, error } = await admin
      .from("exercise_history")
      .select("id")
      .eq("user_id", user.id)
      .eq("client_id", input.clientId)
      .maybeSingle();
    if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
    if (existing) return NextResponse.json({ ok: true, id: existing.id, duplicate: true });
  } else if (input.sessionId) {
    // Legacy fallback: one entry per exercise inside a session.
    const { data: existing } = await admin
      .from("exercise_history")
      .select("id")
      .eq("user_id", user.id)
      .eq("exercise_id", input.exerciseId)
      .eq("session_id", input.sessionId)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, id: existing.id, duplicate: true });
  }

  const { data, error } = await admin
    .from("exercise_history")
    .insert({
      user_id: user.id,
      exercise_id: input.exerciseId,
      session_id: input.sessionId ?? null,
      client_id: input.clientId ?? null,
      sets: input.sets,
      reps: input.reps,
      weight: input.weight,
      unit: input.unit,
      performed_at: input.performedAt ?? new Date().toISOString(),
      note: input.note ?? null,
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}
