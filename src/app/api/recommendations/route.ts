import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_QUESTS } from "@/lib/demo-data";
import { recommendQuests } from "@/lib/game";

const schema = z.object({
  availableMinutes: z.number().int().min(3).max(120),
  favoriteCategories: z.array(z.string()).max(10).default([]),
  accessibilityNeeds: z.array(z.string()).max(10).default([]),
  recovering: z.boolean().default(false),
  limit: z.number().int().min(1).max(8).default(4),
});

/**
 * Server-side quest recommender. Deterministic rules always run first.
 * When OPENAI_API_KEY is configured, the server may re-rank the shortlist;
 * the key is never sent to the browser and results are constrained to known IDs.
 */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  const input = parsed.data;

  const shortlist = recommendQuests(DEMO_QUESTS, [], {
    availableMinutes: input.availableMinutes,
    favoriteCategories: input.favoriteCategories,
    accessibilityNeeds: input.accessibilityNeeds,
    recovering: input.recovering,
  }, Math.min(8, input.limit + 3));

  const fallback = shortlist.slice(0, input.limit);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ source: "rules", quests: fallback, label: "Rule-based recommendations" });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.RECOMMENDATION_MODEL ?? "gpt-4o-mini",
        input: [
          {
            role: "system",
            content: "You rank beginner-safe wellness quests. Never recommend exercise through pain, illness or exhaustion. Return only quest IDs as a JSON array, chosen from the supplied list.",
          },
          {
            role: "user",
            content: JSON.stringify({
              preferences: input,
              candidates: shortlist.map((q) => ({ id: q.id, title: q.title, category: q.category, difficulty: q.difficulty, minutes: q.durationMinutes })),
            }),
          },
        ],
      }),
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error("provider_error");
    const data = await response.json();
    const text = JSON.stringify(data);
    const allowed = new Set(shortlist.map((q) => q.id));
    const ids = [...text.matchAll(/q-[a-z0-9-]+/g)].map((m) => m[0]).filter((id) => allowed.has(id));
    const unique = [...new Set(ids)].slice(0, input.limit);
    if (unique.length === 0) return NextResponse.json({ source: "rules", quests: fallback });
    const ranked = unique.map((id) => shortlist.find((q) => q.id === id)!).filter(Boolean);
    return NextResponse.json({ source: "ai", quests: ranked, label: "AI-assisted recommendations" });
  } catch {
    return NextResponse.json({ source: "rules", quests: fallback });
  }
}
