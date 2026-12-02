"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Button, Card, ConfirmDialog, Modal, SectionTitle, Toggle, Tabs } from "@/components/ui";
import { useGymStore } from "@/lib/store";
import { themeIcon, themeLabel } from "@/lib/theme";

type Tab = "training" | "account" | "privacy" | "notifications" | "accessibility" | "billing" | "about";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("training");
  const user = useGymStore((s) => s.user);
  const preferences = useGymStore((s) => s.preferences);
  const recommender = useGymStore((s) => s.recommender);
  const subscription = useGymStore((s) => s.subscription);
  const updatePreferences = useGymStore((s) => s.updatePreferences);
  const updatePrivacy = useGymStore((s) => s.updatePrivacy);
  const updateNotificationPrefs = useGymStore((s) => s.updateNotificationPrefs);
  const updateRecommender = useGymStore((s) => s.updateRecommender);
  const training = useGymStore((s) => s.trainingProfile);
  const updateTrainingProfile = useGymStore((s) => s.updateTrainingProfile);
  const signOut = useGymStore((s) => s.signOut);
  const exportData = useGymStore((s) => s.exportData);
  const resetAccount = useGymStore((s) => s.resetAccount);
  const sync = useGymStore((s) => s.sync);
  const isDemo = useGymStore((s) => s.isDemo);
  const retryFailedSync = useGymStore((s) => s.retryFailedSync);
  const hydrateFromCloud = useGymStore((s) => s.hydrateFromCloud);
  const flushQueue = useGymStore((s) => s.flushQueue);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [aboutModal, setAboutModal] = useState<"privacy" | "terms" | "help" | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gymquest-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="section-code">Preferences</p>
        <h1 className="mt-1 display text-3xl tracking-tight text-ink">Settings</h1>
        <p className="mt-2 text-sm text-muted">Set your workout defaults, then choose how your data and optional progression are handled.</p>
      </div>

      <Tabs
        tabs={[
          { id: "training", label: "Training", icon: "Dumbbell" },
          { id: "account", label: "Account", icon: "User" },
          { id: "privacy", label: "Privacy", icon: "Shield" },
          { id: "notifications", label: "Notifications", icon: "Bell" },
          { id: "accessibility", label: "Accessibility", icon: "Eye" },
          { id: "billing", label: "Billing", icon: "CreditCard" },
          { id: "about", label: "About", icon: "Info" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "training" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <SectionTitle eyebrow="Workout defaults" title="Training setup" subtitle="Used to shape plans, timers and your logging screen." />
            <div>
              <p className="mono-label mb-2">Goal</p>
              <div className="flex flex-wrap gap-2">
                {(["strength", "muscle", "conditioning"] as const).map((goal) => (
                  <button key={goal} onClick={() => updateTrainingProfile({ goal })} className={training.goal === goal ? "chip border border-signal bg-signal text-on-signal" : "chip border border-line text-muted"}>{goal}</button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <p className="mono-label mb-2">Equipment</p>
              <div className="flex flex-wrap gap-2">
                {(["none", "home", "gym"] as const).map((equipment) => (
                  <button key={equipment} onClick={() => updateTrainingProfile({ equipment })} className={training.equipment === equipment ? "chip border border-signal bg-signal text-on-signal" : "chip border border-line text-muted"}>{equipment}</button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <p className="mono-label mb-2">Training days</p>
              <div className="flex flex-wrap gap-2">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                  <button
                    key={day}
                    onClick={() => updateTrainingProfile({
                      trainingDays: training.trainingDays.includes(day)
                        ? training.trainingDays.filter((d) => d !== day)
                        : [...training.trainingDays, day],
                    })}
                    className={training.trainingDays.includes(day) ? "chip border border-signal bg-signal text-on-signal" : "chip border border-line text-muted"}
                  >{day}</button>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <p className="mono-label mb-2">Session length (minutes)</p>
              <input type="range" min={15} max={90} step={5} value={training.sessionMinutes} onChange={(e) => updateTrainingProfile({ sessionMinutes: Number(e.target.value) })} className="w-full accent-signal" aria-label="Session length in minutes" />
              <p className="mono-label mt-1 text-signal-300">{training.sessionMinutes} min</p>
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Logging" title="Weights & rest" subtitle="Small defaults that make each set faster to record." />
            <div>
              <p className="mono-label mb-2">Weight units</p>
              <div className="flex gap-2">
                {(["kg", "lb"] as const).map((unit) => (
                  <button key={unit} onClick={() => updateTrainingProfile({ unit })} className={training.unit === unit ? "chip border border-signal bg-signal text-on-signal uppercase" : "chip border border-line text-muted uppercase"}>{unit}</button>
                ))}
              </div>
            </div>
            <label className="mt-5 block">
              <span className="mb-1.5 block text-xs text-muted">Default rest between sets (seconds)</span>
              <input type="number" min={15} max={300} step={15} className="input-field" value={training.defaultRestSeconds} onChange={(e) => updateTrainingProfile({ defaultRestSeconds: Math.max(15, Math.min(300, Number(e.target.value))) })} />
            </label>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-xs text-muted">Weight increment ({training.unit})</span>
              <input type="number" min={0.5} max={20} step={0.5} className="input-field" value={training.weightIncrement} onChange={(e) => updateTrainingProfile({ weightIncrement: Math.max(0.5, Number(e.target.value)) })} />
            </label>
            <div className="mt-5 divide-y divide-line border-t border-line">
              <Toggle label="Auto-start rest timer" description="Begin the rest countdown as soon as you log a set." checked={training.autoRestTimer} onChange={(v) => updateTrainingProfile({ autoRestTimer: v })} />
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/workouts"><Button size="sm" icon="Dumbbell">Open workout log</Button></Link>
              <Link href="/onboarding"><Button size="sm" variant="ghost">Replay setup</Button></Link>
            </div>
          </Card>
        </div>
      )}

      {tab === "account" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <SectionTitle eyebrow="Account" title="Your details" />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted">Username</dt><dd className="font-medium text-ink">{user.username}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Email</dt><dd className="font-medium text-ink">{user.email}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Session</dt><dd className="text-right text-chalk">{process.env.NEXT_PUBLIC_SUPABASE_URL ? "Supabase connected" : "Demo Mode"}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Billing</dt><dd className="text-right text-muted">{process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ? "Stripe configured" : "Placeholder"}</dd></div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Real authentication activates automatically when Supabase environment variables are configured. No credentials are stored in this browser.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="ghost" icon="Download" onClick={download}>Export my data</Button>
              <Link href="/onboarding"><Button variant="ghost" icon="Sparkles">Replay onboarding</Button></Link>
              <Button variant="ghost" icon="LogOut" onClick={() => setConfirmSignOut(true)}>Sign out</Button>
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle
              eyebrow="Synchronisation"
              title="Cloud sync"
              subtitle={isDemo ? "Demo Mode keeps everything on this device." : "Your changes are queued locally and replayed when you are online."}
            />
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Status</dt>
                <dd className="font-medium text-ink" aria-live="polite">
                  {isDemo
                    ? "Local only"
                    : sync.hydrating
                      ? "Restoring from cloud…"
                      : sync.status === "error" || sync.failed > 0
                        ? "Needs attention"
                        : sync.pending > 0
                          ? "Changes waiting"
                          : sync.status === "offline"
                            ? "Offline"
                            : "Up to date"}
                </dd>
              </div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Waiting to upload</dt><dd className="font-medium text-ink">{sync.pending}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Failed operations</dt><dd className="font-medium text-ink">{sync.failed}</dd></div>
              {sync.parked > 0 && (
                <div className="flex justify-between gap-4"><dt className="text-muted">Other account</dt><dd className="text-right text-chalk">{sync.parked} kept for later</dd></div>
              )}
              {sync.blocked > 0 && (
                <div className="flex justify-between gap-4"><dt className="text-muted">Unowned</dt><dd className="text-right text-chalk">{sync.blocked} never uploaded</dd></div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Last restored</dt>
                <dd className="text-right text-chalk">{sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleString() : "Not yet"}</dd>
              </div>
            </dl>
            {sync.lastError && !isDemo && (
              <p className="mt-3 text-xs leading-relaxed text-muted">Last error: {sync.lastError}</p>
            )}
            {!isDemo && (
              <div className="mt-5 flex flex-wrap gap-2">
                <Button variant="ghost" icon="RotateCcw" onClick={() => { void flushQueue(); }}>Sync now</Button>
                <Button variant="ghost" icon="Download" onClick={() => { void hydrateFromCloud({ force: true }); }}>Restore from cloud</Button>
                {sync.failed > 0 && (
                  <Button variant="ghost" icon="RotateCcw" onClick={() => { void retryFailedSync(); }}>Retry failed</Button>
                )}
              </div>
            )}
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Pending changes are saved on this device first. Signing out keeps them for the account that made them; they are never uploaded under another account.
            </p>
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Recommendations" title="Your preferences" subtitle="Used by the optional challenge recommendation engine." />
            <label className="block">
              <span className="mb-1.5 block text-xs text-muted">Available time per day (minutes)</span>
              <input
                type="number"
                min={3}
                max={120}
                className="input-field"
                value={recommender.availableMinutes}
                onChange={(e) => updateRecommender({ availableMinutes: Math.max(3, Math.min(120, Number(e.target.value))) })}
              />
            </label>
            <div className="mt-4">
              <Toggle
                label="Recovery mode"
                description="Only show lighter, low-intensity challenges while you rest."
                checked={recommender.recovering}
                onChange={(v) => updateRecommender({ recovering: v })}
              />
            </div>
            <div className="mt-4">
              <span className="mb-2 block text-xs text-muted">Preferred categories</span>
              <div className="flex flex-wrap gap-2">
                {["movement", "learning", "wellness", "exploration", "community"].map((c) => {
                  const active = recommender.favoriteCategories.includes(c);
                  return (
                    <button
                      key={c}
                      onClick={() => updateRecommender({
                        favoriteCategories: active
                          ? recommender.favoriteCategories.filter((x) => x !== c)
                          : [...recommender.favoriteCategories, c],
                      })}
                      className={`chip border ${active ? "border-signal bg-signal text-on-signal" : "border-line bg-surface-2 text-muted"}`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === "privacy" && (
        <Card className="p-5">
          <SectionTitle eyebrow="Privacy" title="Safety and boundaries" subtitle="Private by default. Sensitive health data is never shown publicly." />
          <div className="divide-y divide-line">
            <Toggle label="Public profile" description="Let others see your username, level and title." checked={preferences.privacy.publicProfile} onChange={(v) => updatePrivacy({ publicProfile: v })} />
            <Toggle label="Share activity" description="Show activity categories, never measurements or volume scores." checked={preferences.privacy.showActivity} onChange={(v) => updatePrivacy({ showActivity: v })} />
            <Toggle label="Show achievements" description="Display unlocked badges on a public profile." checked={preferences.privacy.showAchievements} onChange={(v) => updatePrivacy({ showAchievements: v })} />
            <Toggle label="Allow friend requests" description="Others can send you friend requests." checked={preferences.privacy.allowFriendRequests} onChange={(v) => updatePrivacy({ allowFriendRequests: v })} />
            <Toggle label="Location sharing" description="Off by default and not used anywhere in this build." checked={preferences.privacy.locationSharing} onChange={(v) => updatePrivacy({ locationSharing: v })} />
            <Toggle label="Restricted safety mode" description="Extra restrictions on interactions, recommended for minors." checked={preferences.privacy.restrictedMode} onChange={(v) => updatePrivacy({ restrictedMode: v })} />
          </div>
          <div className="mt-5 rounded-sm border border-line bg-surface-2 p-4 text-xs leading-relaxed text-muted">
            <p className="font-semibold text-ink">Our safety commitments</p>
            <p className="mt-1">No direct messaging for minors, restricted adult/minor interactions, content reporting, user blocking and no public health metrics.</p>
          </div>
          <div className="mt-5">
            <Button variant="danger" icon="Trash2" onClick={() => setConfirmDelete(true)}>Delete account &amp; local data</Button>
          </div>
        </Card>
      )}

      {tab === "notifications" && (
        <Card className="p-5">
          <SectionTitle eyebrow="Notifications" title="Quiet by design" subtitle="No guilt-based nudges, no urgency tricks. Everything can be turned off." />
          <div className="divide-y divide-line">
            <Toggle label="Quest availability" checked={preferences.notifications.quests} onChange={(v) => updateNotificationPrefs({ quests: v })} />
            <Toggle label="Achievements" checked={preferences.notifications.achievements} onChange={(v) => updateNotificationPrefs({ achievements: v })} />
            <Toggle label="Community updates" checked={preferences.notifications.community} onChange={(v) => updateNotificationPrefs({ community: v })} />
            <Toggle label="Friend activity" checked={preferences.notifications.friends} onChange={(v) => updateNotificationPrefs({ friends: v })} />
            <Toggle label="Weekly summary" description="A gentle recap, never a streak warning." checked={preferences.notifications.summary} onChange={(v) => updateNotificationPrefs({ summary: v })} />
            <Toggle label="Quiet hours" description="Suppress non-essential notifications overnight." checked={preferences.quietHours} onChange={(v) => updatePreferences({ quietHours: v })} />
          </div>
        </Card>
      )}

      {tab === "accessibility" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <SectionTitle eyebrow="Accessibility" title="Comfort &amp; motion" />
            <div className="divide-y divide-line">
              <Toggle label="Reduced motion" description="Minimise animations and transitions throughout the app." checked={preferences.reducedMotion} onChange={(v) => updatePreferences({ reducedMotion: v })} />
              <Toggle label="Sound effects" description="Level-up and quest-completion chimes." checked={preferences.soundEnabled} onChange={(v) => updatePreferences({ soundEnabled: v })} />
            </div>
            <p className="mt-4 text-xs text-muted">System-level reduced-motion preferences are always respected.</p>
          </Card>
          <Card className="p-5">
            <SectionTitle eyebrow="Accessibility" title="Voluntary needs" subtitle="Used only to tailor quest suggestions. Never shared publicly." />
            <div className="flex flex-wrap gap-2">
              {["Limited mobility", "Seated options", "Low vision", "Sensory sensitive", "Chronic fatigue"].map((need) => {
                const active = preferences.accessibilityNeeds.includes(need);
                return (
                  <button
                    key={need}
                    onClick={() => updatePreferences({
                      accessibilityNeeds: active ? preferences.accessibilityNeeds.filter((n) => n !== need) : [...preferences.accessibilityNeeds, need],
                    })}
                    className={`chip border ${active ? "border-signal bg-signal text-on-signal" : "border-line bg-surface-2 text-muted"}`}
                  >
                    {need}
                  </button>
                );
              })}
            </div>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <SectionTitle eyebrow="Appearance" title="Theme" subtitle="Light, dark, or follow your device. The accent changes with the surface so contrast holds." />
            <div className="grid gap-2 sm:grid-cols-3">
              {(["light", "dark", "system"] as const).map((theme) => {
                const active = preferences.theme === theme;
                return (
                  <button
                    key={theme}
                    onClick={() => updatePreferences({ theme })}
                    aria-pressed={active}
                    className={`flex min-h-14 items-center gap-3 rounded-sm border px-4 text-left text-sm transition-colors ${active ? "border-signal bg-signal text-on-signal" : "border-line bg-surface-2 text-muted hover:border-line-strong hover:text-ink"}`}
                  >
                    <Icon name={themeIcon(theme)} size={17} />
                    <span>
                      <span className="block font-semibold">{themeLabel(theme)}</span>
                      <span className={`block text-[10px] ${active ? "opacity-80" : "text-dim"}`}>
                        {theme === "system" ? "Match device" : `${themeLabel(theme)} surface`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-muted">The header toggle cycles Light → Dark → System. Your choice is saved on this device.</p>
          </Card>
        </div>
      )}

      {tab === "billing" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <SectionTitle eyebrow="Subscription" title={subscription.plan === "plus" ? "GymQuest Plus" : "Free plan"} />
            <p className="text-sm text-muted">
              Current status: <span className="font-semibold text-ink">{subscription.status}</span>
            </p>
            {subscription.renewsAt && <p className="mt-1 text-xs text-muted">Renews {new Date(subscription.renewsAt).toLocaleDateString()}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/plus"><Button icon="Crown">Compare plans</Button></Link>
              {subscription.plan === "plus" && (
                <Button variant="ghost" onClick={() => useGymStore.getState().setSubscription({ plan: "free", status: "inactive", provider: "none" })}>
                  Downgrade (demo)
                </Button>
              )}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted">Billing is a documented integration placeholder until Stripe credentials are configured.</p>
          </Card>
          <Card className="p-5">
            <SectionTitle eyebrow="Data" title="Your data" />
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" icon="Download" onClick={download}>Download JSON export</Button>
              <Button variant="danger" icon="Trash2" onClick={() => setConfirmDelete(true)}>Delete account</Button>
            </div>
          </Card>
        </div>
      )}

      {tab === "about" && (
        <Card className="p-5">
          <SectionTitle eyebrow="About" title="GymQuest" subtitle="A workout log with plans, timers and progression. Challenges are optional." />
          <div className="grid gap-4 text-sm leading-relaxed text-muted sm:grid-cols-2">
            <div>
              <h3 className="mb-2 font-semibold text-ink">Our principles</h3>
              <p>No body-image pressure, no calorie targets, no competitive exercise volume. Progress means logged sets, learning and consistency — with rest built in.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-ink">Demo mode</h3>
              <p>All data shown in this build is clearly labelled demo data stored locally in your browser. No health data is transmitted.</p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="ghost" icon="Shield" onClick={() => setAboutModal("privacy")}>Privacy policy (summary)</Button>
            <Button variant="ghost" icon="Info" onClick={() => setAboutModal("terms")}>Terms of service (summary)</Button>
            <Button variant="ghost" icon="HeartHandshake" onClick={() => setAboutModal("help")}>Help &amp; support</Button>
          </div>
        </Card>
      )}

      <Modal open={aboutModal !== null} onClose={() => setAboutModal(null)} title={aboutModal === "privacy" ? "Privacy policy (summary)" : aboutModal === "terms" ? "Terms of service (summary)" : "Help & support"} size="md">
        <div className="space-y-3 text-sm leading-relaxed text-muted">
          {aboutModal === "privacy" && (
            <>
              <p>In Demo Mode, all data stays in this browser's local storage. No health data, workout logs or personal details are transmitted.</p>
              <p>When real services are configured, Supabase handles authentication and row-level security; Stripe handles payments. You can export or delete your data in Settings.</p>
            </>
          )}
          {aboutModal === "terms" && (
            <>
              <p>GymQuest is a workout log and optional progression tool, not medical advice. Stop if an exercise causes pain and seek professional guidance when needed.</p>
              <p>Plus is cosmetic-only and never buys XP, advantage or competitive ranking. Subscriptions can be cancelled at any time.</p>
            </>
          )}
          {aboutModal === "help" && (
            <>
              <p>Start with <strong className="text-chalk">Workouts</strong> to log a set, follow a plan or use a timer. Your history powers personal records and suggested next weights.</p>
              <p>Challenges, XP and badges are optional. Settings → Training stores your units, rest default and progression increment.</p>
            </>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete your account?"
        message="This clears all locally stored demo data, including quests, achievements and preferences. This cannot be undone."
        confirmLabel="Delete everything"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => { resetAccount(); setConfirmDelete(false); }}
      />
      <SettingsParitySection />
      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out?"
        message="Your local demo data stays on this device. You can sign back in at any time."
        confirmLabel="Sign out"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => { signOut(); setConfirmSignOut(false); }}
      />
    </div>
  );
}


function Stepper({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (next: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-surface-2 p-3">
      <div><p className="text-sm font-semibold text-chalk">{label}</p><p className="mono-label">{min}{unit}–{max}{unit}</p></div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(min, value - step))}>−</Button>
        <span className="font-sans min-w-14 text-center text-lg font-semibold tabular-nums text-chalk">{value}{unit}</span>
        <Button size="sm" variant="ghost" aria-label={`Increase ${label}`} onClick={() => onChange(Math.min(max, value + step))}>+</Button>
      </div>
    </div>
  );
}

function SettingsParitySection() {
  const settings = useGymStore((s) => s.workoutSettings);
  const updateWorkoutSettings = useGymStore((s) => s.updateWorkoutSettings);
  const setUnits = useGymStore((s) => s.setUnits);
  const restoreBackup = useGymStore((s) => s.restoreBackup);
  const exportData = useGymStore((s) => s.exportData);
  const preferences = useGymStore((s) => s.preferences);
  const updatePreferences = useGymStore((s) => s.updatePreferences);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreText, setRestoreText] = useState("");
  const [soundOn, setSoundOn] = useState(true);

  // mirror existing gq-sound for parity with session player
  useState(() => {
    try { setSoundOn(window.localStorage.getItem("gq-sound") !== "off"); } catch { /* ignore */ }
    return null;
  });

  const testVoice = () => {
    try {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance("Ready to go. The first thirty seconds: Bench Press.");
        utterance.rate = settings.voiceRate;
        utterance.pitch = settings.voicePitch;
        window.speechSynthesis.speak(utterance);
      }
    } catch { /* speech unavailable; safe no-op */ }
  };

  const downloadBackup = async () => {
    const { createBackup, serializeBackup, BACKUP_FILENAME } = await import("@/lib/backup");
    const raw = exportData();
    let state: Record<string, unknown> = {};
    try { const parsed = JSON.parse(raw); state = parsed.state ?? parsed; } catch { state = {}; }
    const blob = new Blob([serializeBackup(createBackup(state))], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = BACKUP_FILENAME; a.click(); URL.revokeObjectURL(url);
  };

  const restoreBackupFromText = async () => {
    const { parseBackup } = await import("@/lib/backup");
    const result = parseBackup(restoreText);
    if (!result.ok) { setRestoreNote(`Restore failed: ${result.error}`); return; }
    restoreBackup(result.backup.data);
    setRestoreNote("Restore Backup applied. Reload to see all changes.");
    setRestoreOpen(false); setRestoreText("");
  };

  const restoreFromFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setRestoreText(String(reader.result ?? "")); setRestoreOpen(true); };
    reader.readAsText(file);
  };

  return (
    <Card className="p-5 space-y-4">
      <SectionTitle eyebrow="Settings parity" title="Workout, voice & data" subtitle="Persisted locally in your browser. No forced body metrics." />

      <div className="space-y-3">
        <p className="mono-label">Workout settings</p>
        <Stepper label="Prep timer" value={settings.prepTimerSeconds} min={5} max={30} step={5} unit="s" onChange={(prepTimerSeconds) => updateWorkoutSettings({ prepTimerSeconds })} />
        <Stepper label="Rest timer" value={settings.restTimerSeconds} min={10} max={120} step={5} unit="s" onChange={(restTimerSeconds) => updateWorkoutSettings({ restTimerSeconds })} />
        <div className="flex items-center justify-between bg-surface-2 p-3">
          <div><p className="text-sm font-semibold text-chalk">Default mode</p><p className="mono-label">Time vs reps</p></div>
          <div className="flex border border-line">
            <button type="button" className={`min-h-11 px-3 font-mono text-[10px] uppercase ${settings.defaultMode === "time" ? "bg-signal text-on-signal" : "text-muted"}`} onClick={() => updateWorkoutSettings({ defaultMode: "time" })}>Time</button>
            <button type="button" className={`min-h-11 px-3 font-mono text-[10px] uppercase ${settings.defaultMode === "reps" ? "bg-signal text-on-signal" : "text-muted"}`} onClick={() => updateWorkoutSettings({ defaultMode: "reps" })}>Reps</button>
          </div>
        </div>
        <Toggle label="Background music" description="Optional workout music bed." checked={settings.backgroundMusic} onChange={(backgroundMusic) => updateWorkoutSettings({ backgroundMusic })} />
      </div>

      <div className="space-y-3">
        <p className="mono-label">Voice & audio</p>
        <Toggle label="TTS voice cues" description="Spoken workout cues via Web Speech API." checked={settings.ttsEnabled} onChange={(ttsEnabled) => updateWorkoutSettings({ ttsEnabled })} />
        <Toggle label="Sound effects" description="WebAudio cues + music." checked={settings.soundOn && preferences.soundEnabled} onChange={(soundOnNext) => { updateWorkoutSettings({ soundOn: soundOnNext }); updatePreferences({ soundEnabled: soundOnNext }); setSoundOn(soundOnNext); try { window.localStorage.setItem("gq-sound", soundOnNext ? "on" : "off"); } catch { /* ignore */ } }} />
        <div className="flex items-center justify-between bg-surface-2 p-3">
          <div><p className="text-sm font-semibold text-chalk">Voice rate</p><p className="mono-label">0.5–1.5</p></div>
          <input aria-label="Voice rate" type="range" min={0.5} max={1.5} step={0.1} value={settings.voiceRate} onChange={(e) => updateWorkoutSettings({ voiceRate: Number(e.target.value) })} className="w-28 accent-signal" />
        </div>
        <div className="flex items-center justify-between bg-surface-2 p-3">
          <div><p className="text-sm font-semibold text-chalk">Voice pitch</p><p className="mono-label">0.5–1.5</p></div>
          <input aria-label="Voice pitch" type="range" min={0.5} max={1.5} step={0.1} value={settings.voicePitch} onChange={(e) => updateWorkoutSettings({ voicePitch: Number(e.target.value) })} className="w-28 accent-signal" />
        </div>
        <Button size="sm" variant="ghost" icon="Volume2" onClick={testVoice}>Test Voice</Button>
      </div>

      <div className="space-y-3">
        <p className="mono-label">General & device</p>
        <Toggle label="Keep screen on" description="Screen Wake Lock during active sessions (safe try/catch)." checked={settings.keepScreenOn} onChange={(keepScreenOn) => updateWorkoutSettings({ keepScreenOn })} />
        <Toggle label="Daily reminder" description="Local daily training reminder." checked={settings.dailyReminderEnabled} onChange={(dailyReminderEnabled) => updateWorkoutSettings({ dailyReminderEnabled })} />
        <div className="flex items-center justify-between bg-surface-2 p-3">
          <div><p className="text-sm font-semibold text-chalk">Reminder time</p><p className="mono-label">Local time</p></div>
          <input aria-label="Daily reminder time" type="time" value={settings.dailyReminderTime} onChange={(e) => updateWorkoutSettings({ dailyReminderTime: e.target.value })} className="border border-line-strong bg-surface px-2 py-1 text-sm text-chalk" />
        </div>
        <div className="flex items-center justify-between bg-surface-2 p-3">
          <div><p className="text-sm font-semibold text-chalk">Units</p><p className="mono-label">kg / lbs</p></div>
          <div className="flex border border-line">
            <button type="button" className={`min-h-11 px-3 font-mono text-[10px] uppercase ${settings.units === "kg" ? "bg-signal text-on-signal" : "text-muted"}`} onClick={() => setUnits("kg")}>kg</button>
            <button type="button" className={`min-h-11 px-3 font-mono text-[10px] uppercase ${settings.units === "lbs" ? "bg-signal text-on-signal" : "text-muted"}`} onClick={() => setUnits("lbs")}>lbs</button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <p className="mono-label">Data management</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" icon="Download" onClick={downloadBackup}>Download Backup</Button>
          <Button variant="ghost" icon="Upload" onClick={() => setRestoreOpen(true)}>Restore Backup</Button>
        </div>
        <input type="file" accept="application/json,.json" aria-label="Restore backup file" className="block w-full text-xs text-muted file:mr-3 file:border file:border-line file:bg-transparent file:px-2 file:py-1 file:text-chalk" onChange={(e) => restoreFromFile(e.target.files?.[0] ?? null)} />
        {restoreNote ? <p role="status" className="text-xs text-signal-300">{restoreNote}</p> : null}
      </div>

      <Modal open={restoreOpen} onClose={() => setRestoreOpen(false)} title="Restore Backup" size="md">
        <p className="text-sm text-muted">Paste a GymQuest JSON backup (gymquest-export.json). Validation runs before anything is restored.</p>
        <textarea value={restoreText} onChange={(e) => setRestoreText(e.target.value)} rows={8} className="input-field mt-3 font-mono text-xs" placeholder='{"format":"gymquest-backup",...}' />
        <div className="mt-3 flex gap-2"><Button onClick={restoreBackupFromText}>Validate & Restore</Button><Button variant="ghost" onClick={() => setRestoreOpen(false)}>Cancel</Button></div>
      </Modal>
    </Card>
  );
}
