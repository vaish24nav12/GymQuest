"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Button, Card, ProgressBar, Toggle } from "@/components/ui";
import { Avatar } from "@/components/game";
import { useGymStore } from "@/lib/store";
import type { TrainingProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

const INTERESTS = [
  { id: "movement", label: "Gentle movement", icon: "Footprints" },
  { id: "learning", label: "Learning technique", icon: "BookOpen" },
  { id: "wellness", label: "Recovery & rest", icon: "Moon" },
  { id: "exploration", label: "Trying new activities", icon: "Compass" },
  { id: "community", label: "Training with others", icon: "Users" },
];
const NEEDS = ["Limited mobility", "Seated options", "Low vision", "Sensory sensitive", "Chronic fatigue"];
const GOALS: { id: TrainingProfile["goal"]; label: string; body: string }[] = [
  { id: "strength", label: "Strength", body: "Build your main lifts and follow a steady progression." },
  { id: "muscle", label: "Muscle gain", body: "Structured volume across muscle groups." },
  { id: "conditioning", label: "Conditioning", body: "Circuits and intervals that keep sessions moving." },
];
const EQUIPMENT: { id: TrainingProfile["equipment"]; label: string }[] = [
  { id: "none", label: "Bodyweight" },
  { id: "home", label: "Home equipment" },
  { id: "gym", label: "Full gym" },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STEPS = ["Welcome", "Goal", "Experience", "Time", "Access", "Ready"];

export default function OnboardingPage() {
  const user = useGymStore((s) => s.user);
  const recommender = useGymStore((s) => s.recommender);
  const preferences = useGymStore((s) => s.preferences);
  const training = useGymStore((s) => s.trainingProfile);
  const updateRecommender = useGymStore((s) => s.updateRecommender);
  const updatePreferences = useGymStore((s) => s.updatePreferences);
  const updateTrainingProfile = useGymStore((s) => s.updateTrainingProfile);
  const completeOnboarding = useGymStore((s) => s.completeOnboarding);

  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<string[]>(recommender.favoriteCategories);
  const [goal, setGoal] = useState<TrainingProfile["goal"]>(training.goal);
  const [equipment, setEquipment] = useState<TrainingProfile["equipment"]>(training.equipment);
  const [trainingDays, setTrainingDays] = useState<string[]>(training.trainingDays);
  const [experience, setExperience] = useState<"new" | "some" | "confident">(recommender.experience);
  const [minutes, setMinutes] = useState(training.sessionMinutes);
  const [unit, setUnit] = useState<TrainingProfile["unit"]>(training.unit);
  const [needs, setNeeds] = useState<string[]>(preferences.accessibilityNeeds);
  const [sound, setSound] = useState(preferences.soundEnabled);
  const [reduced, setReduced] = useState(preferences.reducedMotion);

  const toggle = (value: string, list: string[], set: (v: string[]) => void) =>
    set(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  const finish = () => {
    updateRecommender({ favoriteCategories: categories, experience, availableMinutes: minutes });
    updatePreferences({ accessibilityNeeds: needs, soundEnabled: sound, reducedMotion: reduced });
    updateTrainingProfile({ goal, equipment, sessionMinutes: minutes, unit, trainingDays, daysPerWeek: Math.max(2, trainingDays.length) });
    completeOnboarding();
    setStep(5);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <div className="mb-2 flex justify-between text-[11px] text-muted">
          <span>Step {Math.min(step + 1, 6)} of 6</span>
          <span>{STEPS[Math.min(step, 5)]}</span>
        </div>
        <ProgressBar value={(Math.min(step + 1, 6) / 6) * 100} />
      </div>

      <Card className="panel-raised p-6 sm:p-8">
        {step === 0 && (
          <div className="text-center">
            <div className="mx-auto w-fit"><Avatar avatar={user.avatar} size={92} label="Your training avatar" /></div>
            <h1 className="mt-5 display text-3xl text-ink sm:text-3xl">Welcome to GymQuest</h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
              A workout log with plans, timers and progression. Optional challenges add a game layer — never comparisons or calorie targets.
            </p>
            <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
              {[
                { icon: "Dumbbell", title: "Workout log", body: "Sets, reps, weight and rest — history that shows progress." },
                { icon: "ListTodo", title: "Plans & timers", body: "Structured programs and rest, interval or circuit timers." },
                { icon: "TrendingUp", title: "Progression", body: "Personal records and weekly volume from your own log." },
              ].map((item) => (
                <div key={item.title} className="rounded-sm border border-line/30 bg-surface-2/60 p-4">
                  <Icon name={item.icon} size={19} className="text-signal-300" />
                  <p className="mt-2 text-sm font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] text-muted">This takes under a minute. Every answer can be changed later in Settings.</p>
          </div>
        )}

        {step === 1 && (
          <div>
            <p className="mono-label">Training setup</p>
            <h2 className="mt-3 display text-2xl text-ink">What are you training for?</h2>
            <p className="mt-1 text-sm text-muted">This shapes the plans we suggest. You can change it anytime.</p>
            <div className="mt-5 space-y-2">
              {GOALS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setGoal(option.id)}
                  className={cn("flex w-full items-center gap-3 rounded-sm border p-4 text-left transition-colors", goal === option.id ? "border-signal-400/40 bg-signal-500/12" : "border-line/30 bg-surface-2/60 hover:border-line/40")}
                >
                  <span className={cn("h-4 w-4 rounded-sm border-2", goal === option.id ? "border-signal-300 bg-signal-400" : "border-line/50")} />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{option.body}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mono-label mt-6 mb-2">Equipment available</p>
            <div className="flex flex-wrap gap-2">
              {EQUIPMENT.map((item) => (
                <button key={item.id} onClick={() => setEquipment(item.id)} className={cn("chip border", equipment === item.id ? "border-signal/60 bg-signal/15 text-chalk" : "border-line text-muted")}>{item.label}</button>
              ))}
            </div>
            <p className="mono-label mt-6 mb-2">Interests (optional)</p>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((item) => (
                <button key={item.id} onClick={() => toggle(item.id, categories, setCategories)} className={cn("chip border", categories.includes(item.id) ? "border-signal-400/40 bg-signal-500/12 text-signal-100" : "border-line/30 bg-surface-2/60 text-muted")}>
                  <Icon name={item.icon} size={13} className="mr-1 inline" /> {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <p className="mono-label">Optional</p>
            <h2 className="mt-3 display text-2xl text-ink">Where are you starting?</h2>
            <p className="mt-1 text-sm text-muted">There is no wrong answer — plans scale to your experience.</p>
            <div className="mt-5 space-y-2">
              {([
                { id: "new", label: "I'm new to training", body: "Show me clear, beginner-friendly steps." },
                { id: "some", label: "I have some experience", body: "Offer structured programs with progression." },
                { id: "confident", label: "I'm fairly experienced", body: "Give me plans I can run and adjust." },
              ] as const).map((option) => (
                <button
                  key={option.id}
                  onClick={() => setExperience(option.id)}
                  className={cn("flex w-full items-center gap-3 rounded-sm border p-4 text-left transition-colors", experience === option.id ? "border-signal-400/40 bg-signal-500/12" : "border-line/30 bg-surface-2/60 hover:border-line/40")}
                >
                  <span className={cn("h-4 w-4 rounded-sm border-2", experience === option.id ? "border-signal-300 bg-signal-400" : "border-line/50")} />
                  <span>
                    <span className="block text-sm font-semibold text-ink">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-muted">{option.body}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <p className="mono-label">Your week</p>
            <h2 className="mt-3 display text-2xl text-ink">How long is a session?</h2>
            <p className="mt-1 text-sm text-muted">Pick a realistic budget and the days you can train. Both can change later.</p>
            <div className="mt-6">
              <div className="flex items-end justify-between">
                <span className="font-display text-4xl font-semibold text-ink">{minutes}</span>
                <span className="text-sm text-muted">minutes per session</span>
              </div>
              <input type="range" min={15} max={90} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-5 w-full accent-signal-400" aria-label="Session length in minutes" />
              <div className="mt-2 flex justify-between text-[11px] text-muted"><span>15 min</span><span>90 min</span></div>
            </div>
            <p className="mono-label mt-7 mb-2">Preferred training days</p>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => (
                <button key={day} onClick={() => toggle(day, trainingDays, setTrainingDays)} className={cn("chip border", trainingDays.includes(day) ? "border-signal/60 bg-signal/15 text-chalk" : "border-line text-muted")}>{day}</button>
              ))}
            </div>
            <p className="mono-label mt-7 mb-2">Weight units</p>
            <div className="flex gap-2">
              {(["kg", "lb"] as const).map((item) => (
                <button key={item} onClick={() => setUnit(item)} className={cn("chip border uppercase", unit === item ? "border-signal/60 bg-signal/15 text-chalk" : "border-line text-muted")}>{item}</button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <p className="mono-label">Optional · private</p>
            <h2 className="mt-3 display text-2xl text-ink">Anything we should know?</h2>
            <p className="mt-1 text-sm text-muted">Used only to tailor suggestions. Never displayed publicly.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {NEEDS.map((need) => (
                <button key={need} onClick={() => toggle(need, needs, setNeeds)} className={cn("chip border text-sm py-1.5", needs.includes(need) ? "border-signal-400/40 bg-signal-500/12 text-signal-100" : "border-line/30 bg-surface-2/60 text-muted")}>{need}</button>
              ))}
            </div>
            <div className="mt-6 divide-y divide-line/25 border-t border-line/25">
              <Toggle label="Sound effects" description="Chimes for rest timers and level-ups." checked={sound} onChange={setSound} />
              <Toggle label="Reduced motion" description="Minimise animation across the app." checked={reduced} onChange={setReduced} />
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-sm bg-signal-500/15 text-signal-200">
              <Icon name="Dumbbell" size={30} />
            </div>
            <h2 className="mt-5 display text-3xl text-chalk">Your training starts here</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
              Your setup is saved. Open the workout log, pick an exercise and record your first set — everything else grows from that.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <span className="mono-label">{minutes} min/session</span>
              <span className="mono-label">{trainingDays.length || "any"} days</span>
              <span className="mono-label uppercase">{goal} · {equipment} · {unit}</span>
            </div>
            <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href="/workouts"><Button icon="Dumbbell">Log your first workout</Button></Link>
              <Link href="/"><Button variant="ghost" icon="Home">Go to dashboard</Button></Link>
            </div>
          </div>
        )}
      </Card>

      {step < 5 && (
        <div className="mt-5 flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <Button variant="subtle" icon="ChevronRight" className="rotate-180" onClick={() => setStep((s) => s - 1)}>Back</Button>
            ) : (
              <Link href="/"><Button variant="subtle">Skip for now</Button></Link>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step > 0 && step < 4 && (
              <Button variant="ghost" onClick={() => setStep((s) => s + 1)}>Skip step</Button>
            )}
            <Button icon="ChevronRight" onClick={() => (step === 4 ? finish() : setStep((s) => s + 1))}>
              {step === 4 ? "Finish setup" : "Continue"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
