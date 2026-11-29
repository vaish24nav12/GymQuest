"use client";

import { Icon } from "./Icon";
import { Badge, Button, Modal } from "./ui";
import { useGymStore } from "@/lib/store";
import { playChime } from "@/lib/sound";
import type { Quest } from "@/lib/types";

const tone: Record<string, "signal" | "steel" | "ember" | "mint" | "amber"> = {
  daily: "signal", weekly: "steel", learning: "ember", movement: "mint", wellness: "amber",
  exploration: "signal", community: "steel",
};

export function QuestDetailModal({
  quest,
  onClose,
}: {
  quest: Quest | null;
  onClose: () => void;
}) {
  const entry = useGymStore((s) => s.userQuests.find((q) => q.questId === quest?.id));
  const startQuest = useGymStore((s) => s.startQuest);
  const completeQuest = useGymStore((s) => s.completeQuest);
  const soundEnabled = useGymStore((s) => s.preferences.soundEnabled);

  return (
    <Modal open={Boolean(quest)} onClose={onClose} title={quest?.title ?? "Quest"}>
      {quest && (
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={tone[quest.category] ?? "signal"} icon="Compass">{quest.category}</Badge>
            <Badge tone="neutral" icon="Sparkles">{quest.xpReward} XP (capped daily)</Badge>
            <Badge tone="neutral" icon="Clock">~{quest.durationMinutes} min</Badge>
            <Badge tone="neutral">{quest.difficulty}</Badge>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">{quest.description}</p>

          <div className="mt-5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-signal-200">How to complete it</h4>
            <ol className="mt-2 space-y-2">
              {quest.instructions.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm text-muted">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-[10px] font-semibold text-ink">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 rounded-sm border border-line/30 bg-surface-2/60 p-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink"><Icon name="Shield" size={14} /> Safety first</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {quest.safetyNote ?? "Move only in ways that feel comfortable. Stop if something hurts. Learning and rest count as progress."}
            </p>
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            Completion is validated by your own check-in. Rewards are capped per day and never increase for pushing harder or skipping rest.
          </p>

          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Close</Button>
            {entry?.state === "completed" ? (
              <Badge tone="mint" icon="Check">Completed {entry.completedAt ? new Date(entry.completedAt).toLocaleDateString() : ""}</Badge>
            ) : (
              <Button
                icon={entry?.state === "active" ? "Check" : "Play"}
                onClick={() => {
                  if (entry?.state === "active") completeQuest(quest.id);
                  else {
                    startQuest(quest.id);
                    completeQuest(quest.id);
                  }
                  playChime("quest", soundEnabled);
                  onClose();
                }}
              >
                {entry?.state === "active" ? "Mark complete" : "Start quest"}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
