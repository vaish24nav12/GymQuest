"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, Modal, ProgressBar, SectionTitle, Tabs } from "@/components/ui";
import { useGymStore, useLevel } from "@/lib/store";
import { computePathStatuses, QUEST_PATHS, type MapNode, type MapPath, type NodeStatus } from "@/lib/quest-map";
import { playChime } from "@/lib/sound";
import { cn } from "@/lib/utils";

const statusTone: Record<NodeStatus, { ring: string; label: string }> = {
  completed: { ring: "border-signal-400/50 bg-signal-500/20 text-signal-200", label: "Completed" },
  available: { ring: "border-signal-400/50 bg-signal-500/20 text-signal-100", label: "Available" },
  locked: { ring: "border-line/30 bg-surface-2 text-muted", label: "Locked" },
};

function PathCard({
  path,
  statuses,
  onSelect,
}: {
  path: MapPath;
  statuses: Record<string, NodeStatus>;
  onSelect: (node: MapNode) => void;
}) {
  const done = path.nodes.filter((n) => statuses[n.id] === "completed").length;
  return (
    <Card className="p-5" interactive>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border" style={{ color: path.color, borderColor: `${path.color}40`, background: `${path.color}14` }}>
          <Icon name={path.icon} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="display text-lg text-ink">{path.title}</h3>
          <p className="mt-0.5 text-[11px] text-muted">{path.tagline}</p>
        </div>
        <Badge tone="neutral">{done}/{path.nodes.length}</Badge>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">{path.description}</p>
      <ProgressBar value={(done / path.nodes.length) * 100} className="mt-4" />

      <div className="relative mt-6 space-y-3">
        <div className="absolute bottom-6 left-[19px] top-6 w-px bg-surface-2" aria-hidden="true" />
        {path.nodes.map((node, index) => {
          const status = statuses[node.id];
          return (
            <button
              key={node.id}
              onClick={() => onSelect(node)}
              className="relative flex w-full items-center gap-3 rounded-sm p-1.5 text-left transition-colors hover:bg-surface-2"
              aria-label={`${node.title} — ${statusTone[status].label}`}
            >
              <span className={cn("z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border-2 bg-surface-2", statusTone[status].ring)}>
                {status === "completed" ? <Icon name="Check" size={17} /> : status === "locked" ? <Icon name="Lock" size={15} /> : <Icon name={node.icon} size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-ink">{node.title}</span>
                  <span className="text-[10px] text-muted">Node {index + 1}</span>
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted">{node.description}</span>
              </span>
              <Icon name="ChevronRight" size={15} className="shrink-0 text-muted" />
            </button>
          );
        })}
      </div>
    </Card>
  );
}

export default function QuestMapPage() {
  const quests = useGymStore((s) => s.quests);
  const userQuests = useGymStore((s) => s.userQuests);
  const achievements = useGymStore((s) => s.unlockedAchievements);
  const owned = useGymStore((s) => s.ownedCosmetics);
  const startQuest = useGymStore((s) => s.startQuest);
  const completeQuest = useGymStore((s) => s.completeQuest);
  const purchaseCosmetic = useGymStore((s) => s.purchaseCosmetic);
  const equipCosmetic = useGymStore((s) => s.equipCosmetic);
  const soundEnabled = useGymStore((s) => s.preferences.soundEnabled);
  const subscription = useGymStore((s) => s.subscription);
  const level = useLevel();
  const [activePath, setActivePath] = useState(QUEST_PATHS[0].id);
  const [selected, setSelected] = useState<{ node: MapNode; path: MapPath } | null>(null);

  const statusesByPath = useMemo(() => {
    const map: Record<string, Record<string, NodeStatus>> = {};
    QUEST_PATHS.forEach((path) => {
      map[path.id] = computePathStatuses(path, userQuests, achievements, owned, level.level);
    });
    return map;
  }, [userQuests, achievements, owned, level.level]);

  const totalDone = QUEST_PATHS.reduce(
    (sum, path) => sum + path.nodes.filter((n) => statusesByPath[path.id][n.id] === "completed").length,
    0,
  );
  const totalNodes = QUEST_PATHS.reduce((sum, p) => sum + p.nodes.length, 0);

  const selectedStatus = selected ? statusesByPath[selected.path.id][selected.node.id] : null;
  const prerequisiteNames = selected
    ? selected.node.prerequisiteIds.map((id) => selected.path.nodes.find((n) => n.id === id)?.title ?? id)
    : [];

  const activateNode = () => {
    if (!selected) return;
    const { node, path } = selected;
    if (node.kind === "quest" && node.refId) {
      startQuest(node.refId);
      completeQuest(node.refId);
      playChime("quest", soundEnabled);
    } else if (node.kind === "cosmetic" && node.refId) {
      if (!owned.includes(node.refId)) purchaseCosmetic(node.refId);
      // Zustand updates synchronously, so a newly purchased item can be equipped immediately.
      if (useGymStore.getState().ownedCosmetics.includes(node.refId)) equipCosmetic(node.refId);
    }
    void path;
    setSelected(null);
  };

  const actionLabel =
    selected?.node.kind === "quest" ? "Start challenge"
      : selected?.node.kind === "cosmetic" ? (owned.includes(selected.node.refId ?? "") ? "Equip cosmetic" : "Unlock cosmetic")
        : "Got it";

  return (
    <div className="space-y-6">
      <div className="photo-anime relative overflow-hidden frame reveal p-5 sm:p-6">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-code">Challenge map</p>
            <h1 className="mt-1 display text-3xl tracking-tight text-ink sm:text-3xl">Optional milestones, one node at a time</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              Follow a path, complete a node, unlock the next. Paths are self-paced — a locked node is simply a step you haven&apos;t reached yet.
            </p>
          </div>
          <div className="w-full sm:w-56">
            <div className="mb-2 flex justify-between text-xs text-muted"><span>Map progress</span><span>{totalDone}/{totalNodes} nodes</span></div>
            <ProgressBar value={(totalDone / totalNodes) * 100} />
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2">
          {(["completed", "available", "locked"] as NodeStatus[]).map((s) => (
            <span key={s} className={cn("chip border", statusTone[s].ring)}>{statusTone[s].label}</span>
          ))}
        </div>
      </div>

      <div className="md:hidden">
        <Tabs
          tabs={QUEST_PATHS.map((p) => ({ id: p.id, label: p.title, icon: p.icon }))}
          value={activePath}
          onChange={setActivePath}
        />
        <div className="mt-4">
          {(() => {
            const path = QUEST_PATHS.find((p) => p.id === activePath)!;
            return <PathCard path={path} statuses={statusesByPath[path.id]} onSelect={(node) => setSelected({ node, path })} />;
          })()}
        </div>
      </div>

      <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
        {QUEST_PATHS.map((path) => (
          <PathCard key={path.id} path={path} statuses={statusesByPath[path.id]} onSelect={(node) => setSelected({ node, path })} />
        ))}
      </div>

      <Card className="p-5">
        <SectionTitle eyebrow="How it works" title="Progress without pressure" subtitle="Every node is optional. Learning, wellness and rest paths count just as much as movement." />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: "CheckCircle2", title: "Complete nodes", body: "Finish a quest to light up a node and open the next one." },
            { icon: "Lock", title: "Locked is okay", body: "Locked nodes simply need earlier steps. Nothing expires or is lost." },
            { icon: "Gem", title: "Cosmetic rewards", body: "Rewards change how your avatar looks — never how much XP you earn." },
          ].map((item) => (
            <div key={item.title} className="rounded-sm border border-line/30 bg-surface-2/60 p-4">
              <Icon name={item.icon} size={18} className="text-signal-300" />
              <p className="mt-2 text-sm font-semibold text-ink">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </div>
        <Link href="/quests" className="mt-4 inline-block"><Button variant="ghost" size="sm" icon="Compass">Browse all challenges</Button></Link>
      </Card>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.node.title ?? "Node"}>
        {selected && (
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge tone={selectedStatus === "completed" ? "mint" : selectedStatus === "available" ? "signal" : "neutral"}>
                {statusTone[selectedStatus!].label}
              </Badge>
              <Badge tone="neutral">{selected.path.title}</Badge>
              <Badge tone="neutral">{selected.node.kind}</Badge>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted">{selected.node.description}</p>
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-signal-200">Prerequisites</p>
              {prerequisiteNames.length === 0 ? (
                <p className="mt-1.5 text-xs text-muted">None — this is the start of the path.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {prerequisiteNames.map((name, i) => {
                    const met = statusesByPath[selected.path.id][selected.node.prerequisiteIds[i]] === "completed";
                    return (
                      <li key={name} className={cn("flex items-center gap-2 text-xs", met ? "text-signal-200" : "text-muted")}>
                        <Icon name={met ? "Check" : "Lock"} size={13} /> {name}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {selected.node.kind === "milestone" && (
              <p className="mt-4 rounded-sm border border-line/30 bg-surface-2/60 p-3 text-xs text-muted">
                You are level {level.level} — {level.level >= (selected.node.level ?? 999) ? "milestone reached" : `level ${selected.node.level} required`}.
              </p>
            )}
            {selected.node.kind === "cosmetic" && selected.node.refId && (
              <p className="mt-4 rounded-sm border border-line/30 bg-surface-2/60 p-3 text-xs text-muted">
                Cosmetic only. No XP, reward or gameplay advantage is attached.
                {subscription.plan !== "plus" && " Some collections require GymQuest Plus."}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSelected(null)}>Close</Button>
              {selectedStatus === "available" && (selected.node.kind === "quest" || selected.node.kind === "cosmetic") && (
                <Button icon={selected.node.kind === "quest" ? "Play" : "Gem"} onClick={activateNode}>{actionLabel}</Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
