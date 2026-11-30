import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const toggleSchema = z.object({
  exerciseId: z.string().min(1).max(120),
  saved: z.boolean(),
});

/** List saved exercise ids for the authenticated user. */
export async function GET() {
  if (!hasServerSupabase) {
    return NextResponse.json({ saved: [], demo: true });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const { data, error } = await admin
    .from("saved_exercises")
    .select("exercise_id")
    .eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ saved: (data ?? []).map((r: { exercise_id: string }) => r.exercise_id) });
}

/** Toggle a saved exercise for the authenticated user (idempotent). */
export async function POST(request: Request) {
  if (!hasServerSupabase) {
    return NextResponse.json({ error: "DEMO_MODE", message: "Saved exercises are local in Demo Mode." }, { status: 501 });
  }
  const parsed = toggleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });

  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const { exerciseId, saved } = parsed.data;
  if (saved) {
    const { error } = await admin
      .from("saved_exercises")
      .upsert({ user_id: user.id, exercise_id: exerciseId }, { onConflict: "user_id,exercise_id" });
    if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  } else {
    const { error } = await admin
      .from("saved_exercises")
      .delete()
      .eq("user_id", user.id)
      .eq("exercise_id", exerciseId);
    if (error) return NextResponse.json({ error: "DELETE_FAILED", detail: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, exerciseId, saved });
}
