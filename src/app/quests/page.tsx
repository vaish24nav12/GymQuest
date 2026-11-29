"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, SectionTitle, Tabs } from "@/components/ui";
import { QuestCard } from "@/components/game";
import { QuestDetailModal } from "@/components/quest-detail";
import { useGymStore } from "@/lib/store";
import { useSmartRecommendations } from "@/lib/hooks";
import type { Quest, QuestCategory, QuestState } from "@/lib/types";

type CategoryFilter = "all" | QuestCategory;
type StateFilter = "all" | QuestState;

const categories: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "learning", label: "Learning" },
  { id: "movement", label: "Movement" },
  { id: "wellness", label: "Wellness" },
  { id: "exploration", label: "Exploration" },
  { id: "community", label: "Community" },
];

export default function QuestsPage() {
  const quests = useGymStore((s) => s.quests);
  const userQuests = useGymStore((s) => s.userQuests);
  const savedQuestIds = useGymStore((s) => s.savedQuestIds);
  const [savedOnly, setSavedOnly] = useState(false);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [state, setState] = useState<StateFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Quest | null>(null);

  const smart = useSmartRecommendations(4);
  const recommended = smart.quests.map((q) => q.id);

  const visible = quests.filter((q) => {
    const entry = userQuests.find((u) => u.questId === q.id);
    const questState = entry?.state ?? "available";
    return (
      (category === "all" || q.category === category) &&
      (!savedOnly || savedQuestIds.includes(q.id)) &&
      (state === "all" || questState === state) &&
      (search.trim() === "" || `${q.title} ${q.description}`.toLowerCase().includes(search.toLowerCase()))
    );
  });

  return (
    <div className="space-y-6">
      <div className="photo-lift frame reveal p-5 sm:p-7">
        <p className="section-code">Challenge log</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Choose your next <span className="text-signal-300">challenge.</span></h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Every quest is optional and scalable. Skill, recovery and exploration count alongside training — and resting never costs you progress.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search quests</span>
            <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input-field pl-9"
              placeholder="Search quests…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <Button size="sm" icon="Bookmark" variant={savedOnly ? "primary" : "ghost"} onClick={() => setSavedOnly((v) => !v)}>
              Saved {savedQuestIds.length > 0 && `(${savedQuestIds.length})`}
            </Button>
            {(["all", "available", "active", "completed"] as StateFilter[]).map((s) => (
              <Button key={s} size="sm" variant={state === s ? "primary" : "ghost"} onClick={() => setState(s)}>
                {s === "all" ? "All states" : s}
              </Button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          <Tabs tabs={categories} value={category} onChange={setCategory} />
        </div>
      </Card>

      {recommended.length > 0 && state === "all" && category === "all" && !search && (
        <section>
          <SectionTitle eyebrow="Personalised" title="Recommended" subtitle={`${smart.label} · based on preferences, time and recovery.`} />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {recommended.map((id) => {
              const quest = quests.find((q) => q.id === id)!;
              return <QuestCard key={id} quest={quest} entry={userQuests.find((u) => u.questId === id)} onOpen={() => setSelected(quest)} />;
            })}
          </div>
        </section>
      )}

      <section>
        <SectionTitle eyebrow="Catalogue" title={`${visible.length} quest${visible.length === 1 ? "" : "s"}`} />
        {visible.length === 0 ? (
          <EmptyState
            icon="Search"
            title="No challenges match"
            description="Try a different category, state or search term. Resting is always a valid choice."
            action={<Button variant="ghost" onClick={() => { setSearch(""); setCategory("all"); setState("all"); setSavedOnly(false); }}>Clear filters</Button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((quest) => (
              <div key={quest.id} className="relative">
                {recommended.includes(quest.id) && (
                  <span className="absolute -top-2 left-3 z-10 rounded-sm bg-signal-500 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-on-signal">Recommended</span>
                )}
                <QuestCard
                  quest={quest}
                  entry={userQuests.find((u) => u.questId === quest.id)}
                  onOpen={() => setSelected(quest)}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <QuestDetailModal quest={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
