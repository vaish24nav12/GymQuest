import { NextResponse } from "next/server";
import { rateLimit, clientKey } from "@/lib/rate-limit";

interface WgerTranslation { name?: string; description?: string; }
interface WgerExercise { id: number; category?: { name?: string }; equipment?: { name?: string }[]; translations?: WgerTranslation[]; images?: { image?: string }[]; }

const stripHtml = (value = "") => value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

export async function GET(request: Request) {
  const rl = rateLimit(`exercises-external:${clientKey(request)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED", retryAfter: Math.ceil((rl.resetAt - Date.now()) / 1000) }, { status: 429 });
  }
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").toLowerCase().trim();
  const limit = Math.min(12, Math.max(1, Number(searchParams.get("limit") ?? 8)));

  try {
    const response = await fetch("https://wger.de/api/v2/exerciseinfo/?limit=60&language=2", {
      headers: { "User-Agent": "GymQuest/1.0 (public exercise enrichment)" },
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error(`upstream ${response.status}`);
    const data = (await response.json()) as { results?: WgerExercise[] };

    const exercises = (data.results ?? [])
      .map((item) => {
        const translation = item.translations?.[0] ?? {};
        return {
          id: `wger-${item.id}`,
          name: translation.name ?? "Untitled exercise",
          category: item.category?.name ?? "General",
          equipment: (item.equipment ?? []).map((e) => e.name).filter(Boolean),
          description: stripHtml(translation.description).slice(0, 320),
          image: item.images?.[0]?.image ?? null,
        };
      })
      .filter((item) => !q || `${item.name} ${item.category} ${item.equipment.join(" ")}`.toLowerCase().includes(q))
      .slice(0, limit);

    return NextResponse.json({
      source: "wger open exercise database",
      sourceUrl: "https://wger.de/en/software/api",
      exercises,
    });
  } catch {
    return NextResponse.json({ source: "wger", exercises: [], error: "Exercise source unavailable" }, { status: 503 });
  }
}
