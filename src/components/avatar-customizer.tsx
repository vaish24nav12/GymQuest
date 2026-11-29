"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { Badge, Button, Card, SectionTitle, Tabs } from "./ui";
import { Avatar } from "./game";
import { DEMO_COSMETICS } from "@/lib/demo-data";
import { useGymStore, useLevel } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { CosmeticKind } from "@/lib/types";

const kinds: { id: CosmeticKind; label: string }[] = [
  { id: "avatarStyle", label: "Style" },
  { id: "outfit", label: "Outfit" },
  { id: "accessory", label: "Accessory" },
  { id: "aura", label: "Aura" },
  { id: "expression", label: "Expression" },
  { id: "backdrop", label: "Backdrop" },
];

export function AvatarCustomizer() {
  const user = useGymStore((s) => s.user);
  const owned = useGymStore((s) => s.ownedCosmetics);
  const unlockedAchievements = useGymStore((s) => s.unlockedAchievements);
  const equip = useGymStore((s) => s.equipCosmetic);
  const purchase = useGymStore((s) => s.purchaseCosmetic);
  const level = useLevel();
  const [kind, setKind] = useState<CosmeticKind>("avatarStyle");

  const items = DEMO_COSMETICS.filter((c) => c.kind === kind);

  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Character" title="Avatar customizer" subtitle="Expressions, backdrops and unlockable collections. Cosmetic only — never a source of XP or advantage." />
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="flex shrink-0 flex-col items-center gap-3">
          <div className="relative">
            <Avatar avatar={user.avatar} size={120} />
            <span className="absolute -bottom-2 -right-2 rounded-sm border border-line/30 bg-surface px-2 py-1 text-[10px] font-semibold text-signal-200">Lv {level.level}</span>
          </div>
          <p className="text-xs text-muted">{user.username}</p>
        </div>
        <div className="min-w-0 flex-1">
          <Tabs tabs={kinds} value={kind} onChange={setKind} />
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {items.map((item) => {
              const isOwned = owned.includes(item.id);
              const field = (kind === "avatarStyle" ? "style" : kind) as keyof typeof user.avatar;
              const isEquipped = user.avatar[field] === item.id;
              const unlocked =
                item.unlock.type === "free" ||
                (item.unlock.type === "level" && level.level >= Number(item.unlock.value)) ||
                (item.unlock.type === "achievement" && unlockedAchievements.some((a) => a.achievementId === item.unlock.value));
              const requirement =
                item.unlock.type === "level" ? `Level ${item.unlock.value}`
                  : item.unlock.type === "achievement" ? "Achievement"
                    : item.unlock.type === "plus" ? "Plus" : "Available";
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (isOwned) equip(item.id);
                    else if (unlocked || item.premium) purchase(item.id);
                  }}
                  className={cn(
                    "rounded-sm border p-3 text-left transition-colors",
                    isEquipped ? "border-signal-400/40 bg-signal-500/12" : "border-line/30 bg-surface-2/60 hover:border-line/40",
                    !unlocked && !item.premium && "opacity-45",
                  )}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-sm" style={{ background: `${item.color}22`, color: item.color }}>
                    <Icon name={item.icon} size={17} />
                  </span>
                  <span className="mt-2 block truncate text-xs font-semibold text-ink">{item.name}</span>
                  <span className="mt-1 flex items-center gap-1 text-[10px] text-muted">
                    {isEquipped ? <Badge tone="signal">Equipped</Badge> : isOwned ? "Owned" : requirement}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            Premium items are cosmetic-only. <Link href="/plus" className="text-signal-300 hover:underline">See GymQuest Plus</Link>
          </p>
        </div>
      </div>
      <div className="mt-5 border-t border-line/25 pt-4">
        <p className="text-xs font-semibold text-ink">Unlockable collections</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { name: "Explorer Set", count: DEMO_COSMETICS.filter((c) => c.unlock.type === "level").length, tone: "signal" as const },
            { name: "Achievement Set", count: DEMO_COSMETICS.filter((c) => c.unlock.type === "achievement").length, tone: "mint" as const },
            { name: "Celestial Set", count: DEMO_COSMETICS.filter((c) => c.premium).length, tone: "amber" as const },
          ].map((collection) => (
            <Badge key={collection.name} tone={collection.tone} icon="Gem">{collection.name} · {collection.count}</Badge>
          ))}
        </div>
      </div>
    </Card>
  );
}
