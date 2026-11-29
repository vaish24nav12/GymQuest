import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { PwaRegister } from "@/components/pwa-register";

export const metadata: Metadata = {
  title: "GymQuest — Workout log & plans",
  description: "Log sets, reps and weight, follow structured plans, time your rest and track progressive overload. Quests are optional.",
  applicationName: "GymQuest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F3EE" },
    { media: "(prefers-color-scheme: dark)", color: "#101211" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Runs before the first paint so a dark-mode user never sees a light flash.
 * Keep in sync with src/lib/theme.ts (same storage key and fallbacks).
 */
const THEME_INIT = `(function(){try{
var raw=localStorage.getItem("gymquest-demo-v1");
var mode="system";
if(raw){var parsed=JSON.parse(raw);var saved=parsed&&parsed.state&&parsed.state.preferences&&parsed.state.preferences.theme;if(saved==="light"||saved==="dark"||saved==="system")mode=saved;}
var forced=new URLSearchParams(location.search).get("theme");
if(forced==="light"||forced==="dark")mode=forced;
var dark=mode==="dark"||(mode!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
var theme=dark?"dark":"light";
var root=document.documentElement;
root.dataset.theme=theme;
root.style.colorScheme=theme;
var meta=document.querySelector('meta[name="theme-color"]');
if(meta)meta.setAttribute("content",dark?"#101211":"#F5F3EE");
}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="gymquest-theme" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        <AppShell>{children}</AppShell>
        <PwaRegister />
      </body>
    </html>
  );
}
