"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useGymStore } from "./store";
import { recommendQuests } from "./game";
import type { Quest } from "./types";

/** Rehydrates the persisted demo state after mount, avoiding SSR mismatches. */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.resolve(useGymStore.persist.rehydrate()).then(() => {
      if (active) setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);
  return hydrated;
}

export function useMotionEnabled() {
  const preference = useGymStore((s) => s.preferences.reducedMotion);
  const system = useReducedMotion();
  return !preference && !system;
}

export function useSmartRecommendations(limit = 3) {
  const quests = useGymStore((s) => s.quests);
  const recommender = useGymStore((s) => s.recommender);
  const accessibilityNeeds = useGymStore((s) => s.preferences.accessibilityNeeds);
  const local = recommendQuests(quests, [], { ...recommender, accessibilityNeeds }, limit);
  const [remote, setRemote] = useState<{ ids: string[]; source: "rules" | "ai"; label: string } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ ...recommender, accessibilityNeeds, limit }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.quests) return;
        setRemote({ ids: data.quests.map((q: Quest) => q.id), source: data.source, label: data.label });
      })
      .catch(() => {});
    return () => { active = false; controller.abort(); };
  }, [recommender, accessibilityNeeds, limit]);

  const ids = remote?.ids ?? local.map((q) => q.id);
  const list = ids.map((id) => quests.find((q) => q.id === id)).filter(Boolean) as Quest[];
  return { quests: list.slice(0, limit), source: remote?.source ?? "rules", label: remote?.label ?? "Rule-based recommendations" };
}

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
