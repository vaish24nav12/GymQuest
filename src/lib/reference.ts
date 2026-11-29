/** Reference-video parity data. Feature names are kept verbatim where possible. */
export interface ChallengePlan {
  id: string;
  title: string;
  totalDays: number;
  duration: string;
  exerciseCount: number;
  startHref: string;
  kicker: string;
}

export const CHALLENGE_PLANS: ChallengePlan[] = [
  { id: "28-days-calisthenics", title: "28 Days Calisthenics Plan", totalDays: 28, duration: "Day 1 ready", exerciseCount: 6, startHref: "/routines/28-days-calisthenics-day-1", kicker: "Calisthenics" },
  { id: "get-ripped-with-dumbbell", title: "Get Ripped with Dumbbell", totalDays: 14, duration: "Strength", exerciseCount: 5, startHref: "/routines/get-ripped-with-dumbbell-day-1", kicker: "Dumbbell" },
  { id: "full-body-challenge", title: "Full Body Challenge", totalDays: 7, duration: "Full body", exerciseCount: 4, startHref: "/routines/full-body-challenge-day-1", kicker: "Challenge" },
];

export interface BodyFocusOption {
  id: string;
  label: string;
  icon: string;
}

export const BODY_FOCUS_OPTIONS: BodyFocusOption[] = [
  { id: "butt-beginner", label: "Butt Beginner", icon: "Dumbbell" },
  { id: "abs", label: "Abs", icon: "Square" },
  { id: "arm", label: "Arm", icon: "Dumbbell" },
  { id: "forearm", label: "Forearm", icon: "Dumbbell" },
  { id: "chest", label: "Chest", icon: "Dumbbell" },
  { id: "leg", label: "Leg", icon: "Dumbbell" },
  { id: "butt", label: "Butt", icon: "Dumbbell" },
  { id: "shoulder-back", label: "Shoulder & Back", icon: "Dumbbell" },
];

export const WARMUPS = [
  { id: "lower-back-pain-relief", title: "Lower Back Pain Relief", duration: "5 min", href: "/routines/lower-back-pain-relief" },
  { id: "upper-body-stretching", title: "Upper Body Stretching", duration: "6 min", href: "/routines/upper-body-stretching" },
];
