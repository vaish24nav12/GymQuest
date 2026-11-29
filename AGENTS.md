<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## AUTOMATIC GITHUB SYNCHRONISATION

This section is permanent for the GymQuest repository. It applies to every future development task in this repository.

### Policy
- After completing any development task (code, docs, config, tests), automatically perform the full publish sequence below. Do not wait for the user to request a push.
- Repository: GymQuest (PRIVATE). Default branch: main. Remote: origin.
- Never force-push, never rewrite remote history, never make the repo public.

### Publish sequence (run after every task)
1. Review: `git status --short`, `git diff --check`, `git diff --stat`. Inspect all changed files.
2. Security verification: ensure no `.env.local`, credentials, private keys, certificates, temp files, build outputs, or private user data are staged.
3. Validation: run `pnpm typecheck`, `pnpm test`, `pnpm build` (skip full build for docs-only changes). Fix failures before publishing.
4. Stage only intended changes: `git add <files>` (never `git add -A` blindly; verify with `git status`).
5. Commit with a meaningful message (feat/fix/ui/docs/test/chore prefix).
6. Push: `git push origin main` (or the feature branch if on one). Never force-push.
7. Verify: `git status --short`, `git log -1 --oneline`, `git ls-remote origin HEAD`. Confirm the remote contains the new commit.

### Authentication
- Use the existing authenticated Git credential manager or GitHub CLI (`gh`).
- If authentication expires: stop, tell the user, give the official sign-in command (`gh auth login`), do not ask for passwords/tokens in chat, do not store credentials in source files. Resume after auth is restored.

### Conflict handling
- If the remote has new commits: fetch, inspect divergence, attempt a safe merge preserving both sides. Never force-push or discard remote commits. Stop and explain if unresolvable.

### Reporting
- After every task, report: changes made, validation results (tsc/tests/build), GitHub publication (commit hash, message, branch, push status, repo URL). If push failed, state that changes remain local and why. Never claim upload success without verification.

### Do not
- Commit `.env.local`, real credentials, private keys, build outputs, temp files, or unrelated local changes.
- Create empty commits.
- Push unfinished or broken changes.
- Make the repository public.
- Expose tokens in logs.
