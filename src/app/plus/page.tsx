"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, ConfirmDialog, SectionTitle } from "@/components/ui";
import { PremiumUpgradeCard } from "@/components/game";
import { useGymStore } from "@/lib/store";

const features = [
  { label: "Workout log, plans & optional challenges", free: true, plus: true },
  { label: "Workout log & progression", free: true, plus: true },
  { label: "Exercise library & activity history", free: true, plus: true },
  { label: "Basic community participation", free: true, plus: true },
  { label: "Expanded cosmetic collections", free: false, plus: true },
  { label: "Premium themes & personalisation", free: false, plus: true },
  { label: "Advanced progress visualisations", free: false, plus: true },
  { label: "Custom challenge collections", free: false, plus: true },
  { label: "Founder badge & premium share-card frames", free: false, plus: true },
];

export default function PlusPage() {
  const subscription = useGymStore((s) => s.subscription);
  const setSubscription = useGymStore((s) => s.setSubscription);
  const [confirm, setConfirm] = useState<"upgrade" | "downgrade" | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("checkout");
    if (status === "success") setNotice("Payment complete. Your plan updates once Stripe confirms the webhook.");
    if (status === "cancelled") setNotice("Checkout was cancelled. No changes were made.");
  }, []);

  const apply = async () => {
    setBusy(true);
    try {
      if (confirm === "upgrade") {
        const response = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: "plus" }),
        });
        const data = await response.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        if (response.status === 501) {
          setSubscription({ plan: "plus", status: "active", provider: "none", renewsAt: new Date(Date.now() + 30 * 86_400_000).toISOString() });
          setNotice("Payments are not configured — demo subscription activated.");
        } else {
          setNotice(data.message ?? "Checkout could not be started.");
        }
      } else {
        const response = await fetch("/api/portal", { method: "POST" });
        const data = await response.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        setSubscription({ plan: "free", status: "inactive", provider: "none" });
        setNotice("Demo plan switched to Free.");
      }
    } catch {
      setNotice("Network error. Please try again.");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const manage = async () => {
    setBusy(true);
    const response = await fetch("/api/portal", { method: "POST" });
    const data = await response.json();
    if (data.url) window.location.href = data.url;
    else setNotice(data.message ?? "Billing management is not available in Demo Mode.");
    setBusy(false);
  };

  return (
    <div className="space-y-8">
      <div className="photo-card-gym frame reveal p-6 text-left sm:p-8">
        <h1 className="mt-4 display text-4xl leading-none text-chalk sm:text-5xl">Support the work.<br />Never buy an advantage.</h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
          Real training. Real rest. Plus adds expression, personalisation and deeper insight — never XP, never an edge over friends.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { cls: "photo-classic", tag: "Baki", title: "Build", note: "Strength that lasts." },
          { cls: "photo-power", tag: "Power", title: "Push", note: "Show up fully." },
          { cls: "photo-anime", tag: "Toji", title: "Focus", note: "Train with intent." },
          { cls: "photo-female", tag: "Athletic", title: "Grow", note: "Progress without pressure." },
        ].map((item) => (
          <div key={item.title} className={`${item.cls} frame flex min-h-40 flex-col justify-end border border-line p-4`}>
            <span className="mono-label">{item.tag}</span>
            <p className="display text-2xl text-chalk">{item.title}</p>
            <p className="text-xs text-muted">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-muted">Free</p>
          <p className="mt-2 display text-4xl text-ink">$0</p>
          <p className="mt-1 text-xs text-muted">Everything you need to begin.</p>
          <Button variant="ghost" full className="mt-5" disabled={subscription.plan === "free"} onClick={() => setConfirm("downgrade")}>
            {subscription.plan === "free" ? "Current plan" : "Switch to Free"}
          </Button>
          <ul className="mt-5 space-y-2 text-xs text-muted">
            {features.filter((f) => f.free).map((f) => (
              <li key={f.label} className="flex items-center gap-2"><Icon name="Check" size={14} className="text-mint" />{f.label}</li>
            ))}
          </ul>
        </Card>

        <Card className="panel-raised border-signal-400/25 p-6">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.2em] text-signal-200">Plus</p>
          </div>
          <p className="mt-2 display text-4xl text-ink">$7<span className="text-sm font-normal text-muted">/month</span></p>
          <p className="mt-1 text-xs text-muted">Cancel anytime. Clear renewal terms.</p>
          <Button full className="mt-5" icon="Sparkles" disabled={subscription.plan === "plus"} onClick={() => setConfirm("upgrade")}>
            {subscription.plan === "plus" ? "Current plan" : "Upgrade to Plus"}
          </Button>
          <ul className="mt-5 space-y-2 text-xs text-muted">
            {features.map((f) => (
              <li key={f.label} className="flex items-center gap-2">
                <Icon name={f.plus ? "Check" : "X"} size={14} className={f.plus ? "text-mint" : "text-muted"} />
                <span className={f.plus ? "" : "opacity-50"}>{f.label}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <PremiumUpgradeCard onUpgrade={() => setConfirm("upgrade")} />

      <Card className="p-5">
        <SectionTitle eyebrow="Trust" title="What we will never do" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["No XP or reward purchases", "Progression is earned through participation."],
            ["No loot boxes or gambling", "Cosmetics are shown clearly and purchased directly."],
            ["No competitive volume scores", "We don't rank calories, weight or exercise amount."],
            ["No manipulative prompts", "Upgrade decisions are calm, clear and reversible."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-sm border border-line/30 bg-surface-2/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Icon name="Shield" size={15} className="text-signal-300" />{title}</p>
              <p className="mt-1 text-xs text-muted">{body}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-muted">
          Billing integration: Stripe checkout and webhook handlers are implemented as documented placeholders in <code className="text-signal-200">/api/checkout</code> and <code className="text-signal-200">/api/webhooks/stripe</code>. They activate when credentials are configured.
        </p>
      </Card>

      {notice && (
        <div className="border border-signal-400/30 bg-signal-500/8 p-3 text-center text-xs text-signal-300" role="status">
          {notice}
        </div>
      )}
      {subscription.plan === "plus" && (
        <div className="text-center">
          <Button variant="ghost" icon="CreditCard" onClick={manage} disabled={busy}>Manage subscription</Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm === "upgrade" ? "Upgrade to GymQuest Plus?" : "Manage your subscription"}
        message={confirm === "upgrade" ? "You'll continue to Stripe's secure checkout. GymQuest Plus is $7/month, cosmetic-only, and cancel anytime." : "Open the Stripe Customer Portal to change or cancel your plan. In Demo Mode this falls back to local state."}
        confirmLabel={confirm === "upgrade" ? "Continue to Checkout" : "Open billing portal"}
        onCancel={() => setConfirm(null)}
        onConfirm={apply}
      />
    </div>
  );
}
