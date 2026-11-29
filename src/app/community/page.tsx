"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import Image from "next/image";
import { Button, Card, EmptyState, ProgressBar, SectionTitle, Tabs } from "@/components/ui";
import { ChallengeCard } from "@/components/game";
import { useGymStore } from "@/lib/store";
import { cn, relativeTime } from "@/lib/utils";
import type { CommunityPost } from "@/lib/types";

const PORTRAITS = ["/images/avatar-01.jpg", "/images/anime-toji-2.jpg", "/images/anime-baki-2.jpg", "/images/avatar-02.jpg"];
const portraitFor = (name: string) => {
  const index = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % PORTRAITS.length;
  return PORTRAITS[index];
};

export default function CommunityPage() {
  const posts = useGymStore((s) => s.posts);
  const challenges = useGymStore((s) => s.challenges);
  const friends = useGymStore((s) => s.friends);
  const blocked = useGymStore((s) => s.blockedUserIds);
  const privacy = useGymStore((s) => s.preferences.privacy);
  const addPost = useGymStore((s) => s.addPost);
  const react = useGymStore((s) => s.reactToPost);
  const addComment = useGymStore((s) => s.addComment);
  const report = useGymStore((s) => s.reportContent);
  const block = useGymStore((s) => s.blockUser);
  const toggleFriend = useGymStore((s) => s.toggleFriend);
  const joinedTeamIds = useGymStore((s) => s.joinedTeamIds);
  const toggleTeam = useGymStore((s) => s.toggleTeam);
  const [tab, setTab] = useState<"feed" | "challenges" | "teams" | "friends">("feed");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<CommunityPost["kind"]>("learning");
  const [commentFor, setCommentFor] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [menuFor, setMenuFor] = useState<string | null>(null);

  const visiblePosts = posts.filter((p) => !p.hidden && !blocked.includes(p.authorId));

  return (
    <div className="space-y-8">
      <div className="photo-track frame reveal p-5 sm:p-7">
        <p className="section-code">Community</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Train together, <span className="text-signal-300">safely.</span></h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Real people, real encouragement. Share training wins and technique notes — never body metrics or calorie counts.
        </p>
      </div>

      <Tabs
        tabs={[
          { id: "feed", label: "Feed", icon: "Users" },
          { id: "challenges", label: "Challenges", icon: "Target" },
          { id: "teams", label: "Teams", icon: "Shield" },
          { id: "friends", label: "Friends", icon: "UserPlus" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "feed" && (
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-4 xl:col-span-2">
            <Card className="p-5">
              <SectionTitle eyebrow="Share" title="A small win" subtitle="Sessions, personal records and recovery are all worth sharing." />
              <div className="mb-3 flex flex-wrap gap-2">
                {(["learning", "quest", "achievement", "message"] as CommunityPost["kind"][]).map((k) => (
                  <Button key={k} size="sm" variant={kind === k ? "primary" : "ghost"} onClick={() => setKind(k)}>{k}</Button>
                ))}
              </div>
              <textarea
                className="input-field min-h-24 resize-y"
                placeholder="Share a session, a record or a technique note…"
                value={body}
                maxLength={600}
                onChange={(e) => setBody(e.target.value)}
              />
              <div className="mt-3 flex items-center justify-between">
                <p className="text-[11px] text-muted">{body.length}/600 · no sensitive health data</p>
                <Button
                  icon="Send"
                  disabled={body.trim().length < 2}
                  onClick={() => { addPost(body, kind); setBody(""); }}
                >
                  Share
                </Button>
              </div>
            </Card>

            {visiblePosts.length === 0 ? (
              <EmptyState icon="Users" title="Quiet here" description="Be the first to share a training moment with the community." />
            ) : (
              visiblePosts.map((post) => (
                <Card key={post.id} className="p-5">
                  <div className="flex items-start gap-3">
                    <Image
                      src={portraitFor(post.authorName)}
                      alt=""
                      width={36}
                      height={36}
                      className="h-9 w-9 border border-line object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{post.authorName}</span>
                        <span className="mono-label text-[9px]">Lv {post.authorLevel}</span>
                        <span className="mono-label text-[9px]">{post.kind}</span>
                        <span className="text-[11px] text-muted">{relativeTime(post.createdAt)}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-muted">{post.body}</p>
                    </div>
                    <button
                      aria-label="Post options"
                      onClick={() => setMenuFor(menuFor === post.id ? null : post.id)}
                      className="rounded-sm p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
                    >
                      <Icon name="MoreHorizontal" size={17} />
                    </button>
                  </div>

                  {menuFor === post.id && (
                    <div className="mt-3 flex flex-wrap gap-2 rounded-sm border border-line/30 bg-surface-2 p-2">
                      <Button size="sm" variant="ghost" icon="Flag" onClick={() => { report(post.id); setMenuFor(null); }}>Report</Button>
                      <Button size="sm" variant="danger" icon="Ban" onClick={() => { block(post.authorId); setMenuFor(null); }}>Block {post.authorName}</Button>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/25 pt-3">
                    {[
                      { key: "✨", icon: "Sparkles", label: "Inspire" },
                      { key: "💜", icon: "Heart", label: "Appreciate" },
                      { key: "👏", icon: "Award", label: "Kudos" },
                    ].map((reaction) => (
                      <button
                        key={reaction.key}
                        onClick={() => react(post.id, reaction.key)}
                        aria-label={reaction.label}
                        title={reaction.label}
                        className={cn(
                          "inline-flex items-center gap-1.5 border px-2 py-1.5 text-[11px] transition-colors",
                          (post.reactions[reaction.key]?.length ?? 0) > 0 ? "border-signal-400/30 bg-signal-500/12 text-signal-300" : "border-line/30 bg-surface-2 text-muted",
                        )}
                      >
                        <Icon name={reaction.icon} size={14} /> {post.reactions[reaction.key]?.length ?? 0}
                      </button>
                    ))}
                    <Button
                      variant="subtle"
                      size="sm"
                      icon="MessageCircle"
                      onClick={() => setCommentFor(commentFor === post.id ? null : post.id)}
                    >
                      {post.comments.length} comments
                    </Button>
                  </div>

                  {post.comments.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {post.comments.map((c) => (
                        <div key={c.id} className="rounded-sm bg-surface-2 p-2.5 text-xs">
                          <span className="font-semibold text-ink">{c.authorName}</span>
                          <span className="ml-2 text-muted">{c.body}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {commentFor === post.id && (
                    <div className="mt-3 flex gap-2">
                      <input
                        className="input-field"
                        placeholder="Write a kind reply…"
                        value={drafts[post.id] ?? ""}
                        maxLength={300}
                        onChange={(e) => setDrafts({ ...drafts, [post.id]: e.target.value })}
                      />
                      <Button
                        size="sm"
                        disabled={(drafts[post.id] ?? "").trim().length < 2}
                        onClick={() => { addComment(post.id, drafts[post.id] ?? ""); setDrafts({ ...drafts, [post.id]: "" }); setCommentFor(null); }}
                      >
                        Reply
                      </Button>
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-5">
              <SectionTitle eyebrow="Safe by default" title="Your privacy" />
              <div className="space-y-2 text-xs text-muted">
                <p className="flex items-center gap-2"><Icon name={privacy.publicProfile ? "Eye" : "EyeOff"} size={14} /> Profile is {privacy.publicProfile ? "public" : "private"}</p>
                <p className="flex items-center gap-2"><Icon name={privacy.showActivity ? "Eye" : "EyeOff"} size={14} /> Activity sharing is {privacy.showActivity ? "on" : "off"}</p>
                <p className="flex items-center gap-2"><Icon name={privacy.locationSharing ? "Eye" : "EyeOff"} size={14} /> Location sharing is {privacy.locationSharing ? "on" : "off"}</p>
                {privacy.restrictedMode && <p className="flex items-center gap-2"><Icon name="Shield" size={14} /> Restricted safety mode is on</p>}
              </div>
              <Link href="/settings" className="mt-4 block"><Button variant="ghost" size="sm" full icon="Settings">Manage privacy settings</Button></Link>
            </Card>
            <section>
              <SectionTitle eyebrow="Shared goals" title="Community challenges" subtitle="Shared training goals, never a leaderboard." />
              <div className="space-y-3">
                {challenges.map((c) => <ChallengeCard key={c.id} challenge={c} />)}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === "challenges" && (
        <div>
          <SectionTitle eyebrow="Together" title="All challenges" subtitle="Join a shared goal at your own pace." />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {challenges.map((c) => <ChallengeCard key={c.id} challenge={c} />)}
          </div>
        </div>
      )}

      {tab === "teams" && (
        <div>
          <SectionTitle
            eyebrow="Teams"
            title="Find your crew"
            subtitle="Teams share encouragement and participation goals. No rankings, no volume scores, no public health data."
          />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { id: "t-1", name: "The Steady Steps", motto: "Small sessions, every week.", focus: "Movement", members: 28, progress: 64, icon: "Footprints" },
              { id: "t-2", name: "Curious Minds", motto: "Learn something new together.", focus: "Learning", members: 41, progress: 72, icon: "BookOpen" },
              { id: "t-3", name: "Rest Crew", motto: "Recovery is the work.", focus: "Wellness", members: 19, progress: 48, icon: "Moon" },
            ].map((team) => {
              const joined = joinedTeamIds.includes(team.id);
              return (
                <Card key={team.id} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 items-center justify-center border border-signal-400/30 text-signal-300"><Icon name={team.icon} size={20} /></span>
                    <div className="flex-1">
                      <h3 className="display text-lg text-chalk">{team.name}</h3>
                      <p className="text-[11px] text-muted">{team.focus} · {team.members} members</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted">{team.motto}</p>
                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-[11px] text-muted"><span>Weekly participation</span><span>{team.progress}%</span></div>
                    <ProgressBar value={team.progress} />
                  </div>
                  <div className="mt-auto pt-5">
                    <Button full size="sm" variant={joined ? "ghost" : "primary"} icon={joined ? "Check" : "Plus"} onClick={() => toggleTeam(team.id)}>
                      {joined ? "Joined" : "Join team"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
          <p className="mt-4 text-[11px] text-muted">Team progress is anonymous participation, not a leaderboard of effort or body metrics.</p>
        </div>
      )}

      {tab === "friends" && (
        <div>
          <SectionTitle eyebrow="Connections" title="Friends" subtitle="No direct messaging in this build; keep interactions public and kind." />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {friends.length === 0 && <EmptyState icon="UserPlus" title="No friends yet" description="Add a friend from the suggestions below to share encouragement." />}
            {friends.map((f) => (
              <Card key={f.id} className="flex items-center gap-3 p-4">
                <Image src={portraitFor(f.username)} alt="" width={40} height={40} className="h-10 w-10 border border-line object-cover" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-ink">{f.username}</p>
                  <p className="text-[11px] text-muted">Level {f.level} · {f.status}</p>
                </div>
                <Button size="sm" variant="ghost" icon="UserMinus" onClick={() => toggleFriend(f.id)}>Remove</Button>
              </Card>
            ))}
          </div>
          <div className="mt-6">
            <SectionTitle eyebrow="Suggestions" title="People you might know" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[
                { id: "s-1", name: "Rin", level: 6 },
                { id: "s-2", name: "Teo", level: 14 },
                { id: "s-3", name: "Lumi", level: 3 },
              ].map((s) => (
                <Card key={s.id} className="flex items-center gap-3 p-4">
                  <Image src={portraitFor(s.name)} alt="" width={40} height={40} className="h-10 w-10 border border-line object-cover" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-ink">{s.name}</p>
                    <p className="text-[11px] text-muted">Level {s.level}</p>
                  </div>
                  <Button size="sm" variant="ghost" icon="UserPlus" onClick={() => toggleFriend(s.id, { username: s.name, level: s.level })}>Add</Button>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
