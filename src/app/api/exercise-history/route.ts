import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const historySchema = z.object({
  exerciseId: z.string().min(1).max(120),
  sessionId: z.string().max(120).optional(),
  sets: z.number().int().min(0).max(1000),
  reps: z.number().int().min(0).max(1000),
  weight: z.number().min(0).max(10000),
  unit: z.enum(["kg", "lb"]),
});

/** List exercise history for the authenticated user. */
export async function GET(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ history: [], demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { searchParams } = new URL(request.url);
  const exerciseId = searchParams.get("exerciseId");
  let q = admin.from("exercise_history").select("*").eq("user_id", user.id).order("performed_at", { ascending: false }).limit(200);
  if (exerciseId) q = q.eq("exercise_id", exerciseId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ history: data ?? [] });
}

/** Record an exercise history entry (idempotent by sessionId+exerciseId). */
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
  // Idempotency check.
  if (input.sessionId) {
    const { data: existing } = await admin
      .from("exercise_history")
      .select("id")
      .eq("user_id", user.id)
      .eq("exercise_id", input.exerciseId)
      .eq("note", input.sessionId)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true, id: existing.id, duplicate: true });
  }

  const { data, error } = await admin
    .from("exercise_history")
    .insert({
      user_id: user.id,
      exercise_id: input.exerciseId,
      sets: input.sets,
      reps: input.reps,
      weight: input.weight,
      unit: input.unit,
      note: input.sessionId ?? null,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}
