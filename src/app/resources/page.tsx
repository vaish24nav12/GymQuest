"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, EmptyState, SectionTitle, Skeleton } from "@/components/ui";

interface ExternalExercise {
  id: string;
  name: string;
  category: string;
  equipment: string[];
  description: string;
  image: string | null;
}

interface TopicSummary {
  title: string;
  summary: string;
  sourceUrl: string;
}

const TOPICS = [
  { id: "exercise", label: "Exercise" },
  { id: "strength", label: "Strength" },
  { id: "walking", label: "Walking" },
  { id: "mobility", label: "Mobility" },
  { id: "recovery", label: "Recovery" },
  { id: "sleep", label: "Sleep" },
  { id: "progressive-overload", label: "Progressive overload" },
  { id: "periodization", label: "Periodization" },
  { id: "deadlift", label: "Deadlift" },
];

const LINKS = [
  { icon: "BookOpen", title: "Expo & React Native docs", url: "https://docs.expo.dev/", note: "Cross-platform app foundations" },
  { icon: "Shield", title: "WCAG 2.2 quick reference", url: "https://www.w3.org/WAI/WCAG22/quickref/", note: "Accessibility criteria" },
  { icon: "Heart", title: "Apple Human Interface Guidelines", url: "https://developer.apple.com/design/human-interface-guidelines", note: "Platform design patterns" },
  { icon: "CreditCard", title: "Stripe docs", url: "https://docs.stripe.com/", note: "Payments, billing and tax" },
  { icon: "Activity", title: "Supabase docs", url: "https://supabase.com/docs", note: "Auth, Postgres and RLS" },
  { icon: "Dumbbell", title: "wger exercise database", url: "https://wger.de/en/software/api", note: "Open exercise data used above" },
];

export default function ResourcesPage() {
  const [query, setQuery] = useState("");
  const [exercises, setExercises] = useState<ExternalExercise[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(false);
  const [searched, setSearched] = useState(false);
  const [topic, setTopic] = useState("exercise");
  const [summary, setSummary] = useState<TopicSummary | null>(null);
  const [loadingTopic, setLoadingTopic] = useState(true);

  const loadTopic = async (id: string) => {
    setLoadingTopic(true);
    try {
      const response = await fetch(`/api/learn/topics?topic=${id}`);
      setSummary(await response.json());
    } finally {
      setLoadingTopic(false);
    }
  };

  const search = async () => {
    setLoadingExercises(true);
    setSearched(true);
    try {
      const response = await fetch(`/api/exercises/external?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      setExercises(data.exercises ?? []);
    } finally {
      setLoadingExercises(false);
    }
  };

  useEffect(() => {
    void loadTopic("exercise");
    void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-8">
      <div className="photo-lift frame border border-line p-5 sm:p-7">
        <p className="section-code">Library & sources</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">
          Technique, recovery and <span className="text-signal-300">trusted sources.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          GymQuest uses open, public data sources for educational enrichment. All results are attributed and never presented as your personal health data.
        </p>
      </div>

      <Card className="p-5">
        <SectionTitle eyebrow="Public API" title="Exercise explorer (open data)" subtitle="Open exercise data from wger. Search by name, category or equipment." />
        <div className="flex gap-2">
          <input
            className="input-field"
            placeholder="Try 'balance', 'chair' or 'stretch'…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void search()}
          />
          <Button icon="Search" onClick={() => void search()}>Search</Button>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {loadingExercises ? (
            [0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)
          ) : exercises.length === 0 ? (
            <div className="sm:col-span-2 xl:col-span-3">
              <EmptyState icon="Search" title={searched ? "No exercises found" : "Ready to explore"} description="Try a broader search term." />
            </div>
          ) : (
            exercises.map((item) => (
              <div key={item.id} className="bg-bg/40 p-4">
                <Badge tone="signal">{item.category}</Badge>
                <p className="display mt-2 text-lg capitalize text-chalk">{item.name}</p>
                <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">{item.description || "No description supplied by the source."}</p>
                {item.equipment.length > 0 && (
                  <p className="mono-label mt-3">Equipment: {item.equipment.join(", ")}</p>
                )}
              </div>
            ))
          )}
        </div>
        <p className="mt-4 text-[11px] text-muted">
          Source: <a className="text-signal-300 hover:underline" href="https://wger.de/en/software/api" target="_blank" rel="noreferrer">wger open exercise database</a>
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle eyebrow="Public API" title="Learn a topic" subtitle="Short, attributed summaries from Wikipedia." />
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((item) => (
              <button
                key={item.id}
                onClick={() => { setTopic(item.id); void loadTopic(item.id); }}
                className={`chip border ${topic === item.id ? "border-signal-400/50 bg-signal-500/12 text-signal-300" : "border-line/30 text-muted"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-5 bg-bg/40 p-4">
            {loadingTopic ? (
              <Skeleton className="h-24" />
            ) : (
              <>
                <p className="display text-xl text-chalk">{summary?.title}</p>
                <p className="mt-2 text-xs leading-relaxed text-muted">{summary?.summary}</p>
                <a href={summary?.sourceUrl} target="_blank" rel="noreferrer" className="mono-label mt-3 inline-flex items-center gap-1 text-signal-300 hover:underline">
                  Read on Wikipedia <Icon name="ChevronRight" size={12} />
                </a>
              </>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <SectionTitle eyebrow="References" title="Trusted resources" subtitle="Documentation and standards used to build and review GymQuest." />
          <div className="space-y-2">
            {LINKS.map((link) => (
              <a key={link.title} href={link.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 bg-bg/40 p-3 transition-colors hover:border-signal-400/40">
                <span className="flex h-9 w-9 items-center justify-center border border-signal-400/30 text-signal-300"><Icon name={link.icon} size={16} /></span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-chalk">{link.title}</span>
                  <span className="mono-label">{link.note}</span>
                </span>
                <Icon name="ChevronRight" size={15} className="text-muted" />
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
