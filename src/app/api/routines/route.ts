import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const routineSchema = z.object({
  id: z.string().uuid().optional(),
  clientId: z.string().min(1).max(120).optional(),
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional(),
  exercises: z.array(z.record(z.string(), z.unknown())).max(100),
  updatedAt: z.string().datetime().optional(),
});

/** List personal routines for the authenticated user, including tombstones. */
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
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ routines: data ?? [] });
}

/** Create or update a personal routine (ownership enforced, idempotent by clientId). */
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
  const updatedAt = input.updatedAt ?? new Date().toISOString();
  const values = {
    name: input.name,
    description: input.description ?? "",
    exercises: input.exercises,
    updated_at: updatedAt,
  };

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
      .update({ ...values, client_id: input.clientId ?? null, deleted_at: null })
      .eq("id", input.id)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: "UPDATE_FAILED", detail: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, id: input.id, clientId: input.clientId });
  }

  if (input.clientId) {
    const { data: existing } = await admin
      .from("personal_routines")
      .select("id")
      .eq("user_id", user.id)
      .eq("client_id", input.clientId)
      .maybeSingle();
    if (existing) {
      const { error } = await admin
        .from("personal_routines")
        .update({ ...values, deleted_at: null })
        .eq("id", existing.id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: "UPDATE_FAILED", detail: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: existing.id, clientId: input.clientId });
    }
  }

  const { data, error } = await admin
    .from("personal_routines")
    .insert({ user_id: user.id, ...values, client_id: input.clientId ?? null })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "CREATE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, clientId: input.clientId });
}

/** Soft-delete a personal routine so hydration elsewhere cannot resurrect it. */
export async function DELETE(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const clientId = searchParams.get("clientId");
  if (!id && !clientId) return NextResponse.json({ error: "MISSING_ID" }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const now = new Date().toISOString();
  let q = admin
    .from("personal_routines")
    .update({ deleted_at: now, updated_at: now })
    .eq("user_id", user.id);
  if (id) q = q.eq("id", id);
  if (clientId) q = q.eq("client_id", clientId);
  const { error } = await q;
  if (error) return NextResponse.json({ error: "DELETE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, deleted: true });
}
