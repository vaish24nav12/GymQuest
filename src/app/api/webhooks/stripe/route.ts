import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

type EventObject = Record<string, unknown> & {
  id?: string;
  customer?: string | { id?: string };
  subscription?: string | { id?: string };
  client_reference_id?: string | null;
  metadata?: Record<string, string>;
  status?: string;
  payment_status?: string;
};

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "WEBHOOK_NOT_CONFIGURED", message: "Set STRIPE_WEBHOOK_SECRET (Stripe CLI gives a local one)." }, { status: 501 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "MISSING_SIGNATURE" }, { status: 400 });

  const Stripe = (await import("stripe")).default;
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let event: { type: string; data: { object: EventObject } };
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret) as unknown as typeof event;
  } catch {
    return NextResponse.json({ error: "INVALID_SIGNATURE" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_MISCONFIGURED" }, { status: 500 });

  const obj = event.data.object;
  const handled = ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"];
  if (!handled.includes(event.type)) return NextResponse.json({ received: true, ignored: event.type });

  const subscriptionId =
    event.type === "checkout.session.completed"
      ? typeof obj.subscription === "string" ? obj.subscription : obj.subscription?.id
      : obj.id;
  const customerId = typeof obj.customer === "string" ? obj.customer : obj.customer?.id ?? null;
  const metadata = obj.metadata ?? {};
  let userId: string | undefined = obj.client_reference_id ?? metadata.user_id;
  let status = obj.status;

  if (subscriptionId && !status) {
    try {
      const subscription = await stripe.subscriptions.retrieve(subscriptionId);
      status = subscription.status;
      userId = userId ?? (subscription.metadata?.user_id as string | undefined);
    } catch {
      // Transient or synthetic test subscription: fall back to event context.
      status = event.type === "checkout.session.completed" ? "active" : undefined;
    }
  }
  if (!userId && subscriptionId) {
    const { data } = await admin.from("subscriptions").select("user_id").eq("stripe_subscription_id", subscriptionId).maybeSingle();
    userId = data?.user_id;
  }
  if (!userId) return NextResponse.json({ received: true, warning: "No user reference" });

  const active = event.type !== "customer.subscription.deleted" && (status === "active" || status === "trialing" || event.type === "checkout.session.completed");
  const { error } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan: active ? "plus" : "free",
      status: active ? (status === "trialing" ? "trialing" : "active") : "inactive",
      provider: "stripe",
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId ?? null,
      renews_at: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) return NextResponse.json({ error: "PERSISTENCE_FAILED", detail: error.message }, { status: 500 });

  return NextResponse.json({ received: true, user_id: userId, subscription_id: subscriptionId });
}
