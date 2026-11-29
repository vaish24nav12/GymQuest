import { NextResponse } from "next/server";

const TOPICS: Record<string, string> = {
  exercise: "Physical_exercise",
  strength: "Strength_training",
  walking: "Walking",
  mobility: "Mobility_(anatomy)",
  flexibility: "Stretching",
  recovery: "Recovery_(sports)",
  sleep: "Sleep",
  mindfulness: "Mindfulness",
  yoga: "Yoga",
  squat: "Squat_(exercise)",
  deadlift: "Deadlift",
  bench: "Bench_press",
  benchpress: "Bench_press",
  progressiveoverload: "Progressive_overload",
  "progressive-overload": "Progressive_overload",
  periodization: "Periodization",
  hypertrophy: "Hypertrophy",
  dumbbell: "Dumbbell",
  resistance: "Resistance_training",
  "resistance-training": "Resistance_training",
  plank: "Plank_(exercise)",
};

/** Short, sourced educational summaries from Wikipedia's public REST API. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("topic") ?? "exercise";
  const title = TOPICS[key] ?? TOPICS.exercise;

  try {
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`, {
      headers: { "User-Agent": "GymQuest/1.0 (educational quest enrichment)" },
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error(`upstream ${response.status}`);
    const data = (await response.json()) as {
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    return NextResponse.json({
      source: "Wikipedia",
      sourceUrl: data.content_urls?.desktop?.page ?? "https://en.wikipedia.org",
      title: data.title ?? title.replaceAll("_", " "),
      summary: data.extract ?? "Summary unavailable.",
    });
  } catch {
    return NextResponse.json({ source: "Wikipedia", title: "Topic unavailable", summary: "Try another topic.", sourceUrl: "https://en.wikipedia.org" }, { status: 503 });
  }
}
