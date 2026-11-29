# GymQuest — GitHub setup guide

## Repository

- **Name:** GymQuest
- **Visibility:** PRIVATE
- **Default branch:** main
- **Description:** GymQuest - Premium fitness and workout platform

## Authentication

GitHub CLI is required. Install and authenticate:

```bash
# Install (Debian/Ubuntu)
sudo apt install gh
# or follow https://cli.github.com

gh auth login
# Choose GitHub.com → HTTPS → Login with a web browser
gh auth status
```

Do not paste personal access tokens into the repository or chat.

## Create the private repository and push (run once)

```bash
cd /gymquest
gh repo create GymQuest --private --source=. --remote=origin --push --description "GymQuest - Premium fitness and workout platform"
```

This creates the repo, sets `origin`, and pushes `main`.

## Clone

```bash
gh repo clone <your-username>/GymQuest
# or
git clone https://github.com/<your-username>/GymQuest.git
```

## Daily workflow

```bash
git pull origin main
git checkout -b feature/my-change
# ... edit ...
git add -A
git commit -m "feat: ..."
git push -u origin feature/my-change
gh pr create
```

## Environment variables

Copy `.env.example` to `.env.local` and fill in real values. Never commit `.env.local` (it is gitignored).

Server-only variables (must never be exposed to the browser): `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `OPENAI_API_KEY`.

Public variables (may be exposed): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL`.

## Run the project

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

## Deploy

See `docs/REAL_SERVICES.md` for Supabase/Stripe/OpenAI setup. Register `/api/webhooks/stripe` in the Stripe dashboard.
PY