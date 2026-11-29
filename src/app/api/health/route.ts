import { NextResponse } from "next/server";
import { supabaseConfigured } from "@/lib/supabase/client";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "GymQuest",
    mode: supabaseConfigured ? "supabase" : "demo",
    demoLabel: supabaseConfigured ? null : "All data is locally stored demo data.",
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    timestamp: new Date().toISOString(),
  });
}
