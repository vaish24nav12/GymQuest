# Skills, APIs and resources

## Installed skill sets (167 total)

- **App/runtime**: Expo official skills (25), React Native engineering (79), Expo design system and native UI.
- **Design**: Anthropic `frontend-design`, `theme-factory`, `brand-guidelines`; wshobson UI design pack; bergside style skills; MengTo UI/web-design skills; `audit-ai-design-slop`, `no-ai-design-slop`, `design-first-ui-prompting`.
- **Engineering**: Anthropic `webapp-testing`, `web-artifacts-builder`, `mcp-builder`, `skill-creator`; Vercel `web-design-guidelines`; Pikakit `security-scanner`, `code-review`, `seo-optimizer`, `project-planner`; React Native testing/build/release skills.
- **Research**: REA `reverse-engineer-anything` + `rea-analysis-optimization`; Stripe skills (11, including `stripe-implementation-planner`).

Skills live in `/root/.agents/skills` and are auto-discovered by OpenCode.

## Public APIs wired into the app

| API | Auth | Use | Endpoint |
| --- | --- | --- | --- |
| Supabase | keys in `.env.local` | Auth, Postgres, RLS, reward RPCs | `supabase.co` |
| Stripe | test keys in `.env.local` | Checkout, Billing, Tax, Portal, webhooks | `api.stripe.com` |
| OpenAI | key in `.env.local` | Optional server-side quest reranking | `api.openai.com` |
| wger exercise database | none | Exercise explorer on `/resources` | `/api/exercises/external` |
| Wikipedia REST | none | Educational topic summaries on `/resources` | `/api/learn/topics` |

All third-party APIs are called **server-side** through route handlers with caching and graceful fallbacks. No keys are exposed to the browser.

## Key references

- Expo: https://docs.expo.dev/
- React Native: https://reactnative.dev/docs/getting-started
- Next.js: https://nextjs.org/docs
- Tailwind CSS: https://tailwindcss.com/docs
- Supabase: https://supabase.com/docs
- Stripe: https://docs.stripe.com/
- WCAG 2.2: https://www.w3.org/WAI/WCAG22/quickref/
- Apple HIG: https://developer.apple.com/design/human-interface-guidelines
- Material Design: https://m3.material.io/
- wger API: https://wger.de/en/software/api
- Wikipedia REST: https://en.wikipedia.org/api/rest_v1/
