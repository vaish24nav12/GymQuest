import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, hasServerSupabase } from "@/lib/supabase/server";

const schema = z.object({ plan: z.literal("plus") });

/** Stripe-hosted Checkout for the GymQuest Plus subscription. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_PLUS;
  if (!secret || !price) {
    return NextResponse.json(
      { error: "PAYMENTS_NOT_CONFIGURED", message: "Set STRIPE_SECRET_KEY and STRIPE_PRICE_PLUS to enable billing." },
      { status: 501 },
    );
  }

  let userId: string | undefined;
  let email: string | undefined;
  let demo = false;

  if (hasServerSupabase) {
    const supabase = await createClient();
    const { data } = await supabase!.auth.getUser();
    userId = data.user?.id;
    email = data.user?.email ?? undefined;
  }

  // Test-mode convenience: the clearly-labelled demo identity lets the full
  // Checkout → webhook → subscription flow be exercised before real auth is wired.
  if (!userId && process.env.DEMO_CHECKOUT_USER_ID) {
    userId = process.env.DEMO_CHECKOUT_USER_ID;
    email = "demo@gymquest.local";
    demo = true;
  }
  if (!userId) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });

  const Stripe = (await import("stripe")).default;
  const stripe = new Stripe(secret);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? request.headers.get("origin") ?? "http://localhost:3000";
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: userId,
    customer_email: email,
    success_url: `${origin}/plus?checkout=success`,
    cancel_url: `${origin}/plus?checkout=cancelled`,
    allow_promotion_codes: false,
    automatic_tax: { enabled: true },
    subscription_data: { metadata: { user_id: userId } },
    metadata: { plan: "plus", user_id: userId, demo: demo ? "true" : "false" },
  });

  return NextResponse.json({ url: session.url, demo });
}
