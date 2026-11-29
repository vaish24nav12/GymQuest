/** Primary product navigation. Kept pure so active states are testable. */

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Extra route prefixes that belong to this area. */
  match?: string[];
}

export const PRIMARY_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "Home" },
  { href: "/workouts", label: "Train", icon: "Dumbbell", match: ["/session/"] },
  { href: "/sessions", label: "Explore", icon: "Compass", match: ["/exercises", "/routines"] },
  { href: "/progress", label: "Progress", icon: "BarChart3", match: ["/report"] },
  { href: "/community", label: "Community", icon: "Users" },
];

const PAGE_LABELS: Record<string, string> = {
  "/": "Home",
  "/workouts": "Train",
  "/sessions": "Explore",
  "/exercises": "Exercise library",
  "/progress": "Progress",
  "/report": "Report",
  "/community": "Community",
  "/settings": "Settings",
  "/profile": "Profile",
  "/achievements": "Achievements",
  "/quests": "Challenges",
  "/quest-map": "Challenge map",
  "/coach": "Training planner",
  "/resources": "Resources",
  "/plus": "GymQuest Plus",
  "/onboarding": "Get started",
};

export function isNavActive(href: string, pathname: string): boolean {
  const item = PRIMARY_NAV.find((entry) => entry.href === href);
  if (href === "/") return pathname === "/";
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  return Boolean(item?.match?.some((prefix) => pathname === prefix || pathname.startsWith(prefix)));
}

export function pageLabel(pathname: string): string {
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  if (pathname.startsWith("/session/")) return "Session";
  if (pathname.startsWith("/routines/")) return "Routine";
  return "GymQuest";
}
