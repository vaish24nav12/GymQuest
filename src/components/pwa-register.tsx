"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Button } from "./ui";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        void navigator.serviceWorker.register("/sw.js").then((reg) => {
          void reg.update();
        }).catch(() => {});
      });
      // Apply a newly activated worker without a manual reload.
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        window.location.reload();
      });
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!prompt || dismissed) return null;

  return (
    <div className="fixed bottom-24 right-4 z-40 max-w-[240px] border border-signal-400/40 bg-surface p-3 lg:bottom-6">
      <p className="mono-label mb-2">Take it with you</p>
      <p className="text-xs leading-relaxed text-muted">Install GymQuest for a full-screen, offline-ready experience.</p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" icon="Download" onClick={() => { void prompt.prompt(); setPrompt(null); }}>Install</Button>
        <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>Not now</Button>
      </div>
      <Icon name="Zap" size={12} className="absolute right-2 top-2 text-signal-300" />
    </div>
  );
}
