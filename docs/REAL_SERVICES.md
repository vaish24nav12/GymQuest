# Connecting real services

GymQuest already contains the full server-side integration. It runs in **Demo Mode** until credentials are supplied. To connect live services:

## Automated setup (recommended)

Once the missing credentials are available, two commands complete provisioning:

```bash
# 1. Database + RLS + reward RPCs (needs a Supabase Personal Access Token)
SUPABASE_ACCESS_TOKEN=sbpat_... pnpm setup:db

# 2. Stripe product, price and webhook (needs a Stripe secret key)
STRIPE_SECRET_KEY=sk_... NEXT_PUBLIC_APP_URL=https://your.domain pnpm setup:billing
```

`setup:db` applies `supabase/schema.sql` through the Supabase Management API and verifies the tables via PostgREST. A personal access token is required because `sb_secret_*` API keys cannot execute SQL. Create one at https://supabase.com/dashboard/account/tokens.
`setup:billing` creates a $7/month recurring Plus price, registers the webhook and writes the IDs into `.env.local`.

## 1. Create `.env.local`

```bash
cd /gymquest
cp .env.example .env.local
```

Fill in the values below. **Never** prefix a secret with `NEXT_PUBLIC_` — those are bundled into browser code.

```env
# Supabase (auth + database)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY   # server only

# Stripe (subscription billing)
STRIPE_SECRET_KEY=sk_...
STRIPE_PRICE_PLUS=price_...                       # recurring Plus price
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_...

# Optional AI recommendation reranking (server only)
OPENAI_API_KEY=sk-...
RECOMMENDATION_MODEL=gpt-4o-mini

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## 2. Database

In Supabase SQL editor, run `supabase/schema.sql`. It creates all normalized tables, indexes, RLS policies and the `award_xp` / `complete_quest` RPCs with idempotency keys and daily reward caps.

Enable email auth in Supabase → Authentication → Providers. Add your site URL to allowed redirect URLs.

## 3. Stripe

Create a recurring price for Plus, then register the webhook:

```
https://YOUR-DOMAIN/api/webhooks/stripe
```

Subscribe to `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.

## 4. Verify and restart

```bash
pnpm build
pnpm start
curl http://localhost:3000/api/health
```

The response reports `"mode": "supabase"` and `"stripe": true` when configured. Restart the dev/production server after changing env vars.

## What changes when connected

- Real email/password auth and session refresh via `src/proxy.ts`.
- Server-authoritative XP, achievements and quest validation through Supabase RPCs.
- Row-level security keeps each user's data private.
- Stripe Checkout and webhook-driven subscription state (no client-side privilege).
- Optional server-side AI reranking of quest recommendations; the API key never reaches the browser.

If you paste the credentials here I can apply them directly, or you can add them to `.env.local` yourself and I'll verify the live endpoints.
