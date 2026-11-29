"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { createClient, supabaseConfigured } from "@/lib/supabase/client";
import { useGymStore } from "@/lib/store";

type Mode = "signin" | "signup" | "reset";

export default function AuthPage() {
  const router = useRouter();
  const signInDemo = useGymStore((s) => s.signInDemo);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const demoOnly = !supabaseConfigured;

  const handleDemo = () => {
    signInDemo(username || "Trainee");
    router.push("/");
  };

  const handleSignIn = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setError(error.message); return; }
    useGymStore.setState({ isAuthenticated: true, isDemo: false });
    router.push("/");
  };

  const handleSignUp = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username: username.trim() || email.split("@")[0] } },
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setMessage("Check your email to confirm your account, then sign in.");
    setMode("signin");
  };

  const handleReset = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?mode=reset`,
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setMessage("Password reset email sent. Check your inbox.");
  };

  return (
    <div className="grid-shell max-w-md space-y-6 py-10">
      <div>
        <p className="section-code">Account</p>
        <h1 className="mt-1 display text-3xl tracking-tight text-ink">
          {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Reset password"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {demoOnly
            ? "Supabase is not configured. You can continue in Demo Mode — data stays on this device."
            : "Use your email and password. Your data syncs across devices when signed in."}
        </p>
      </div>

      {demoOnly ? (
        <Card className="p-5 space-y-4">
          <SectionTitle title="Demo Mode" subtitle="No account required. Data stays local." />
          <label className="block">
            <span className="mono-label">Display name</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field mt-1"
              placeholder="Trainee"
            />
          </label>
          <Button full onClick={handleDemo}>Continue in Demo Mode</Button>
        </Card>
      ) : (
        <Card className="p-5 space-y-4">
          {mode !== "reset" ? (
            <>
              {mode === "signup" ? (
                <label className="block">
                  <span className="mono-label">Display name</span>
                  <input value={username} onChange={(e) => setUsername(e.target.value)} className="input-field mt-1" placeholder="Trainee" />
                </label>
              ) : null}
              <label className="block">
                <span className="mono-label">Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field mt-1" placeholder="you@example.com" />
              </label>
              <label className="block">
                <span className="mono-label">Password</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field mt-1" placeholder="••••••••" />
              </label>
            </>
          ) : (
            <label className="block">
              <span className="mono-label">Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input-field mt-1" placeholder="you@example.com" />
            </label>
          )}

          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {message ? <p className="text-sm text-signal-300">{message}</p> : null}

          <div className="flex flex-col gap-2">
            {mode === "signin" ? (
              <>
                <Button full disabled={busy || !email || !password} onClick={handleSignIn}>
                  {busy ? "Signing in…" : "Sign in"}
                </Button>
                <Button full variant="ghost" onClick={() => setMode("signup")}>Create account</Button>
                <Button full variant="ghost" onClick={() => setMode("reset")}>Forgot password</Button>
              </>
            ) : mode === "signup" ? (
              <>
                <Button full disabled={busy || !email || !password} onClick={handleSignUp}>
                  {busy ? "Creating…" : "Create account"}
                </Button>
                <Button full variant="ghost" onClick={() => setMode("signin")}>Back to sign in</Button>
              </>
            ) : (
              <>
                <Button full disabled={busy || !email} onClick={handleReset}>
                  {busy ? "Sending…" : "Send reset email"}
                </Button>
                <Button full variant="ghost" onClick={() => setMode("signin")}>Back to sign in</Button>
              </>
            )}
          </div>
        </Card>
      )}

      <Card className="p-4 text-xs text-muted">
        <p>
          Real accounts require Supabase configuration. See <code>docs/REAL_SERVICES.md</code>. Demo Mode keeps all data on this device.
        </p>
      </Card>
    </div>
  );
}