"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { Badge, Button, IconButton, Skeleton } from "./ui";
import { LevelBadge, NotificationPanel, LevelUpOverlay, XpGainToast } from "./game";
import { RestTimerPill } from "./RestTimerPill";
import { useGymStore, useLevel } from "@/lib/store";
import { useHydrated, useMotionEnabled } from "@/lib/hooks";
import { isNavActive, pageLabel, PRIMARY_NAV } from "@/lib/nav";
import { nextThemeMode, resolveTheme, themeColor, themeIcon, themeLabel } from "@/lib/theme";
import { cn } from "@/lib/utils";

const SECONDARY_NAV = [
  { href: "/exercises", label: "Exercise library", icon: "Search" },
  { href: "/coach", label: "Training planner", icon: "Calendar" },
  { href: "/quests", label: "Challenges", icon: "ListTodo" },
  { href: "/quest-map", label: "Challenge map", icon: "Map" },
  { href: "/achievements", label: "Achievements", icon: "Trophy" },
  { href: "/resources", label: "Resources", icon: "BookOpen" },
  { href: "/plus", label: "GymQuest Plus", icon: "Crown" },
  { href: "/profile", label: "Profile", icon: "User" },
  { href: "/settings", label: "Settings", icon: "Settings" },
];

function Splash() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" />
      </div>
    </div>
  );
}

function ThemeToggle() {
  const theme = useGymStore((s) => s.preferences.theme);
  const updatePreferences = useGymStore((s) => s.updatePreferences);
  return (
    <IconButton
      label={`Theme: ${themeLabel(theme)}. Switch theme`}
      icon={themeIcon(theme)}
      onClick={() => updatePreferences({ theme: nextThemeMode(theme) })}
    />
  );
}

function LoginGate() {
  const signInDemo = useGymStore((s) => s.signInDemo);
  const [name, setName] = useState("");
  return (
    <div className="relative flex min-h-dvh items-center justify-center p-5">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="panel-raised w-full max-w-sm p-7">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center bg-signal text-on-signal">
            <Icon name="Zap" size={22} strokeWidth={2.4} />
          </span>
          <div>
            <h1 className="display text-2xl leading-none">GymQuest</h1>
            <p className="mono-label mt-1 whitespace-nowrap text-[8px] tracking-[0.08em]">Workout log &amp; plans</p>
          </div>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-muted">
          Sign in to keep training. This build runs in <strong className="text-ink">Demo Mode</strong> until Supabase credentials are configured.
        </p>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-xs text-muted">Trainee name</span>
          <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Trainee" />
        </label>
        <Button full className="mt-4" onClick={() => signInDemo(name)} icon="Sparkles">Enter Demo Mode</Button>
        <p className="mt-4 text-center text-[11px] text-muted">No real health data is collected or transmitted.</p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const isAuthenticated = useGymStore((s) => s.isAuthenticated);
  const isDemo = useGymStore((s) => s.isDemo);
  const user = useGymStore((s) => s.user);
  const reducedMotion = useGymStore((s) => s.preferences.reducedMotion);
  const theme = useGymStore((s) => s.preferences.theme);
  const level = useLevel();
  const notifications = useGymStore((s) => s.notifications);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  const motionEnabled = useMotionEnabled();
  const setSubscription = useGymStore((s) => s.setSubscription);

  useEffect(() => {
    let active = true;
    fetch("/api/subscription")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.plan || data.provider !== "stripe") return;
        setSubscription({ plan: data.plan, status: data.status, provider: data.provider, renewsAt: data.renewsAt ?? undefined });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [setSubscription]);

  useEffect(() => {
    if (!isAuthenticated || isDemo) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void (async () => {
      const { createClient, supabaseConfigured } = await import("@/lib/supabase/client");
      if (supabaseConfigured) {
        try {
          const supabase = createClient();
          const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
          if (active && data.user) {
            useGymStore.getState().setAuthUser({
              id: data.user.id,
              email: data.user.email ?? undefined,
              username: (data.user.user_metadata?.username as string | undefined) ?? undefined,
            });
          } else if (active) {
            // No live session: an expired or revoked cookie. Return to the login gate.
            // Queued operations stay parked on this device for the account that made them.
            useGymStore.getState().signOut();
            return;
          }
          // Session expiry mid-use: return to the login gate instead of leaving stale
          // account data on screen.
          const { data: listener } = supabase?.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_OUT") useGymStore.getState().signOut();
          }) ?? { data: { subscription: null } };
          unsubscribe = () => listener?.subscription?.unsubscribe();
        } catch {
          // Identity could not be resolved. Sync stays blocked by flushQueue's guard.
        }
      }
      if (!active) return;
      await useGymStore.getState().hydrateFromCloud();
    })();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [isAuthenticated, isDemo]);

  // Apply the preference, follow the OS when set to System, and keep the
  // browser chrome colour in step. The pre-paint script does the first frame.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const forced = new URLSearchParams(window.location.search).get("theme");
      const resolved = forced === "light" || forced === "dark" ? forced : resolveTheme(theme, media.matches);
      const root = document.documentElement;
      root.dataset.theme = resolved;
      root.style.colorScheme = resolved;
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor(resolved));
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  if (!hydrated) return <Splash />;
  if (!isAuthenticated) return <LoginGate />;

  const label = pageLabel(pathname);

  return (
    <div className="relative min-h-dvh bg-bg">
      <a
        href="#app-shell-main"
        className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:bg-signal focus:px-4 focus:py-2 focus:text-sm focus:text-on-signal"
      >
        Skip to content
      </a>

      {/* Desktop sidebar — primary areas, then everything else. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <Link href="/" className="flex items-center gap-3 px-3">
          <span className="flex h-10 w-10 items-center justify-center bg-signal text-on-signal">
            <Icon name="Zap" size={21} strokeWidth={2.4} />
          </span>
          <div>
            <p className="display text-xl leading-none">GymQuest</p>
            <p className="mono-label mt-1 whitespace-nowrap text-[8px] tracking-[0.08em]">Workout log &amp; plans</p>
          </div>
        </Link>

        <p className="mono-label mt-9 px-3">Train</p>
        <nav className="mt-2 space-y-0.5" aria-label="Main navigation">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors",
                  active ? "edge-active bg-signal-50 text-signal-300" : "text-muted hover:bg-surface-2 hover:text-chalk",
                )}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
                {active && <span className="ml-auto h-1.5 w-1.5 bg-signal" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 space-y-0.5 border-t border-line pt-5">
          <p className="mono-label px-3 pb-2">More</p>
          {SECONDARY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
                pathname === item.href ? "edge-active bg-signal-50 text-signal-300" : "text-muted hover:bg-surface-2 hover:text-chalk",
              )}
            >
              <Icon name={item.icon} size={18} />
              {item.label}
            </Link>
          ))}
        </div>

        <div className="mt-auto border border-line bg-surface-2 p-3">
          <div className="flex items-center gap-3">
            <LevelBadge level={level.level} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-xs font-semibold uppercase text-chalk">{user.username}</p>
              <p className="mono-label truncate">{level.title}</p>
            </div>
            <Link href="/profile" aria-label="Open profile">
              <Icon name="ChevronRight" size={16} className="text-muted" />
            </Link>
          </div>
          {isDemo && <p className="mt-2 text-center text-[10px] text-muted">Demo Mode · local data</p>}
        </div>
      </aside>

      <div className="relative z-40 lg:ml-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-bg/95 px-3 backdrop-blur sm:gap-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 lg:hidden" aria-label="GymQuest home">
            <span className="flex h-8 w-8 items-center justify-center bg-signal text-on-signal">
              <Icon name="Zap" size={17} strokeWidth={2.4} />
            </span>
            <span className="display hidden text-lg min-[400px]:inline">GymQuest</span>
          </Link>
          <p className="hidden items-center gap-2 lg:flex">
            <span className="text-signal-300">//</span>
            <span className="mono-label">{label}</span>
          </p>
          {isDemo && <Badge tone="amber" className="hidden sm:inline-flex">Demo</Badge>}
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Link href="/workouts" className="hidden sm:block">
              <Button size="sm" icon="Dumbbell">Log workout</Button>
            </Link>
            <ThemeToggle />
            <div className="relative">
              <IconButton label={`Notifications${unread ? `, ${unread} unread` : ""}`} icon="Bell" onClick={() => setNotificationsOpen(true)} />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-sm border border-ember-200 bg-ember-100 px-1 font-mono text-[9px] font-semibold text-ember-700">
                  {unread}
                </span>
              )}
            </div>
            <Link href="/profile" aria-label="Profile" className="lg:hidden">
              <LevelBadge level={level.level} size="sm" />
            </Link>
          </div>
        </header>

        <motion.main
          key={pathname}
          id="app-shell-main"
          className="grid-shell pb-28 pt-5 sm:pt-7 lg:pb-12"
          initial={motionEnabled ? { opacity: 0, y: 10 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionEnabled ? 0.3 : 0, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="grid grid-cols-1 lg:grid-12">
            <div className="col-span-full">{children}</div>
          </div>
        </motion.main>
      </div>

      {/* Mobile bottom navigation — five areas, 56px+ targets, safe-area aware. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur lg:hidden"
        aria-label="Main navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {PRIMARY_NAV.map((item) => {
            const active = isNavActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 py-2 font-mono text-[9px] font-semibold uppercase tracking-wide transition-colors",
                  active ? "text-chalk" : "text-muted",
                )}
              >
                {active && <span className="absolute inset-x-3 top-0 h-0.5 bg-signal" />}
                <span className={cn("flex h-7 w-9 items-center justify-center rounded-sm", active && "bg-signal-50 text-signal-300")}>
                  <Icon name={item.icon} size={18} />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <NotificationPanel open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <RestTimerPill />
      <LevelUpOverlay />
      <XpGainToast />
    </div>
  );
}
