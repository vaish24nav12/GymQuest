import { NextResponse } from "next/server";
import { createAdminClient, createClient, hasServerSupabase } from "@/lib/supabase/server";

export async function GET() {
  if (!hasServerSupabase) {
    return NextResponse.json({ plan: "free", status: "inactive", provider: "none", demo: true });
  }
  let userId: string | undefined;
  const supabase = await createClient();
  const { data } = await supabase!.auth.getUser();
  userId = data.user?.id;
  if (!userId && process.env.DEMO_CHECKOUT_USER_ID) userId = process.env.DEMO_CHECKOUT_USER_ID;
  if (!userId) return NextResponse.json({ plan: "free", status: "inactive", provider: "none" });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ plan: "free", status: "inactive", provider: "none" });
  const { data: row } = await admin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
  return NextResponse.json({
    plan: row?.plan ?? "free",
    status: row?.status ?? "inactive",
    provider: row?.provider ?? "none",
    renewsAt: row?.renews_at ?? null,
  });
}
