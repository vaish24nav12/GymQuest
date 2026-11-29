import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient, hasServerSupabase } from "@/lib/supabase/server";
import { GAME_RULES } from "@/lib/game";

const schema = z.object({
  questId: z.string().uuid().optional(),
  amount: z.number().int().min(0).max(GAME_RULES.maxQuestXp),
  reason: z.string().min(1).max(120),
  idempotencyKey: z.string().min(8).max(120),
});

/**
 * Server-side reward pipeline. All XP validation, capping and duplicate
 * prevention happens in the database RPC — the client is never trusted.
 * In Demo Mode this endpoint is intentionally unavailable.
 */
export async function POST(request: Request) {
  if (!hasServerSupabase) {
    return NextResponse.json(
      {
        error: "DEMO_MODE",
        message: "Rewards are calculated by the local demo engine. Configure Supabase to enable server-side XP.",
      },
      { status: 501 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase!.auth.getUser();
  if (!user) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const { data, error } = await admin.rpc("award_xp", {
    p_user: user.id,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
    p_reference: parsed.data.questId ?? null,
    p_idempotency: parsed.data.idempotencyKey,
  });

  if (error) return NextResponse.json({ error: "REWARD_FAILED", detail: error.message }, { status: 400 });
  return NextResponse.json({ awarded: data, cappedDaily: GAME_RULES.dailyXpCap });
}
