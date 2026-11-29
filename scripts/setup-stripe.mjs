#!/usr/bin/env node
/**
 * Create the GymQuest Plus product, recurring price and webhook endpoint in Stripe,
 * then write the resulting IDs into .env.local.
 *
 * Usage: STRIPE_SECRET_KEY=sk_... NEXT_PUBLIC_APP_URL=https://your.app node scripts/setup-stripe.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import Stripe from "stripe";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env.local");
const envText = readFileSync(envPath, "utf8");
const env = Object.fromEntries(
  envText.split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => l.split(/=(.*)/s).slice(0, 2)),
);

const secret = process.env.STRIPE_SECRET_KEY || env.STRIPE_SECRET_KEY;
if (!secret) {
  console.error("Missing STRIPE_SECRET_KEY. Add it to .env.local or pass it as an env var.");
  process.exit(1);
}
const appUrl = process.env.NEXT_PUBLIC_APP_URL || env.NEXT_PUBLIC_APP_URL || "http://localhost:3006";
const stripe = new Stripe(secret);

console.log("Creating GymQuest Plus product…");
const product = await stripe.products.create({
  name: "GymQuest Plus",
  description: "Cosmetics, personalisation and deeper progress insights. No XP or competitive advantages.",
});

const price = await stripe.prices.create({
  product: product.id,
  unit_amount: 700,
  currency: "usd",
  recurring: { interval: "month" },
  nickname: "GymQuest Plus Monthly",
});
console.log("Price created:", price.id);

let webhookSecret = "";
try {
  const endpoint = await stripe.webhookEndpoints.create({
    url: `${appUrl}/api/webhooks/stripe`,
    enabled_events: ["checkout.session.completed", "customer.subscription.updated", "customer.subscription.deleted"],
    description: "GymQuest subscription state",
  });
  webhookSecret = endpoint.secret;
  console.log("Webhook created:", endpoint.id);
} catch (error) {
  console.warn("Webhook creation skipped:", error.message);
  console.warn("Create it manually at https://dashboard.stripe.com/webhooks with the events listed in the script.");
}

const updates = {
  STRIPE_SECRET_KEY: secret,
  STRIPE_PRICE_PLUS: price.id,
  STRIPE_WEBHOOK_SECRET: webhookSecret || env.STRIPE_WEBHOOK_SECRET || "",
};
let next = envText;
for (const [key, value] of Object.entries(updates)) {
  const regex = new RegExp(`^${key}=.*$`, "m");
  next = regex.test(next) ? next.replace(regex, `${key}=${value}`) : `${next}\n${key}=${value}`;
}
writeFileSync(envPath, next);
console.log(".env.local updated. Rebuild and restart the app to activate billing.");
