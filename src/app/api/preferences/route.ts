import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient, hasServerSupabase } from "@/lib/supabase/server";

const prefsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  soundEnabled: z.boolean().optional(),
  reducedMotion: z.boolean().optional(),
  quietHours: z.boolean().optional(),
  notifications: z.record(z.string(), z.boolean()).optional(),
  privacy: z.record(z.string(), z.boolean()).optional(),
  accessibilityNeeds: z.array(z.string().max(60)).max(30).optional(),
});

/** Get preferences for the authenticated user. */
export async function GET() {
  if (!hasServerSupabase) return NextResponse.json({ preferences: null, demo: true });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { data, error } = await admin
    .from("user_preferences")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "READ_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ preferences: data ?? null });
}

/** Upsert preferences for the authenticated user. */
export async function POST(request: Request) {
  if (!hasServerSupabase) return NextResponse.json({ error: "DEMO_MODE" }, { status: 501 });
  const parsed = prefsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const input = parsed.data;
  const update: Record<string, unknown> = { user_id: user.id, updated_at: new Date().toISOString() };
  if (input.theme !== undefined) update.theme = input.theme;
  if (input.soundEnabled !== undefined) update.sound_enabled = input.soundEnabled;
  if (input.reducedMotion !== undefined) update.reduced_motion = input.reducedMotion;
  if (input.quietHours !== undefined) update.quiet_hours = input.quietHours;
  if (input.notifications !== undefined) update.notifications = input.notifications;
  if (input.privacy !== undefined) update.privacy = input.privacy;
  if (input.accessibilityNeeds !== undefined) update.accessibility_needs = input.accessibilityNeeds;

  const { error } = await admin
    .from("user_preferences")
    .upsert(update, { onConflict: "user_id" });
  if (error) return NextResponse.json({ error: "WRITE_FAILED", detail: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
