import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const routineSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional(),
  exercises: z.array(z.record(z.string(), z.unknown())).max(100),
});

/** List personal routines for the authenticated user. */
export async function GET() {
  if (!hasServerSupabase) return NextResponse.json({ routines: [], demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { data, error } = await admin
    .from("personal_routines")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ routines: data ?? [] });
}

/** Create or update a personal routine (ownership enforced). */
export async function POST(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const parsed = routineSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const input = parsed.data;
  if (input.id) {
    // Update only if owned.
    const { data: existing } = await admin
      .from("personal_routines")
      .select("id")
      .eq("id", input.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!existing) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const { error } = await admin
      .from("personal_routines")
      .update({ name: input.name, description: input.description ?? "", exercises: input.exercises, updated_at: new Date().toISOString() })
      .eq("id", input.id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: "UPDATE_FAILED", detail: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: input.id });
  }

  const { data, error } = await admin
    .from("personal_routines")
    .insert({ user_id: user.id, name: input.name, description: input.description ?? "", exercises: input.exercises })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "CREATE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id });
}

/** Delete a personal routine (ownership enforced). */
export async function DELETE(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "MISSING_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { error } = await admin
    .from("personal_routines")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "DELETE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
