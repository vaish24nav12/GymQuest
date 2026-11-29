import Link from "next/link";
import { Button, Card } from "./ui";
import { CHALLENGE_PLANS } from "@/lib/reference";

/** Reference: challenge carousel with featured plans and direct Start Day buttons. */
export function ChallengeCarousel() {
  return (
    <section>
      <div className="section-head">
        <div>
          <p className="section-code">Challenge</p>
          <h2 className="display mt-1 text-[26px] leading-tight text-chalk sm:text-[30px]">Featured plans</h2>
        </div>
      </div>
      <div className="scroll-thin -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {CHALLENGE_PLANS.map((plan) => (
          <Card key={plan.id} className="w-[260px] shrink-0 snap-start p-4">
            <p className="mono-label text-[9px] text-signal-300">{plan.kicker.toUpperCase()}</p>
            <h3 className="display mt-1 text-2xl leading-tight text-chalk">{plan.title}</h3>
            <p className="mono-label mt-2 leading-snug">{plan.totalDays} DAYS · {plan.exerciseCount} EXERCISES · {plan.duration.toUpperCase()}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
              <Link href={plan.startHref} className="block"><Button full icon="Play">Day 1</Button></Link>
              <Link href={plan.startHref.replace(/day-\d+$/, "day-2")} className="block"><Button full variant="ghost">Day 2</Button></Link>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
