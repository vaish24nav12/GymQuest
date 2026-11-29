import { NextResponse } from "next/server";
import { createAdminClient, createClient, hasServerSupabase } from "@/lib/supabase/server";

/** Stripe Customer Portal session for plan management and cancellation. */
export async function POST() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "PAYMENTS_NOT_CONFIGURED" }, { status: 501 });

  let userId: string | undefined;
  if (hasServerSupabase) {
    const supabase = await createClient();
    const { data } = await supabase!.auth.getUser();
    userId = data.user?.id;
  }
  if (!userId && process.env.DEMO_CHECKOUT_USER_ID) userId = process.env.DEMO_CHECKOUT_USER_ID;
  if (!userId) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });
  const { data } = await admin.from("subscriptions").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (!data?.stripe_customer_id) return NextResponse.json({ error: "NO_CUSTOMER", message: "Subscribe first to manage billing." }, { status: 404 });

  const Stripe = (await import("stripe")).default;
  const stripe = new Stripe(secret);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const session = await stripe.billingPortal.sessions.create({
    customer: data.stripe_customer_id,
    return_url: `${origin}/settings`,
  });
  return NextResponse.json({ url: session.url });
}
