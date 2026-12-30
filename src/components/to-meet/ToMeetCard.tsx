"use client";
import { Check } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import type { PersonDetailApi } from "@/lib/queries/types";
import { useApproachPlan } from "@/lib/queries/to-meet";
import { cn } from "@/lib/utils";
import { journeySteps, stepLabel } from "./labels";
import type { ApproachActions } from "./useApproachActions";

/** On the profile of someone to meet: why, when they come up, and the next step. */
export function ToMeetCard({ person, actions }: { person: PersonDetailApi; actions: ApproachActions }) {
  const { plan, today } = useApproachPlan();
  const now = plan.find((a) => a.person.id === person.id);
  return (
    <section aria-label="To meet" className="surface mb-5 space-y-3.5 rounded-lg p-4">
      <div>
        <h2 className="text-headline text-fg">Why you want to meet</h2>
        <p className="mt-0.5 text-subhead whitespace-pre-wrap text-fg-2 select-text">{person.meetReason || "No reason yet. Edit to add one: it’s what you’ll read on the day."}</p>
        {now && <p className="mt-1.5 text-footnote font-medium text-accent-text">{stepLabel(now, today)}</p>}
      </div>
      <Journey person={person} />
      <div className="flex flex-wrap gap-2">
        <GlassButton variant="primary" size="sm" onClick={() => actions.meet(person)}>
          We met
        </GlassButton>
        <GlassButton variant="soft" size="sm" onClick={() => actions.approach(person)}>
          Approached
        </GlassButton>
        <GlassButton variant="ghost" size="sm" onClick={() => actions.date(person)}>
          Set a date
        </GlassButton>
      </div>
    </section>
  );
}

/** Added → approached → met, with dates. Stays on the profile once they're in the network. */
export function Journey({ person }: { person: PersonDetailApi }) {
  const steps = journeySteps(person);
  if (!steps) return null;
  return (
    <ol className="grid grid-cols-3">
      {steps.map((s, i) => (
        <li key={s.label} className="relative pr-2">
          {i < steps.length - 1 && <span aria-hidden className={cn("absolute top-[9px] right-0 left-5 h-0.5 rounded-full", steps[i + 1]!.done ? "bg-accent-fill" : "bg-fill-3")} />}
          <span aria-hidden className={cn("relative grid size-5 place-items-center rounded-full", s.done ? "bg-accent-fill text-accent-fg" : "bg-fill-3")}>
            {s.done && <Check size={12} strokeWidth={3.4} />}
          </span>
          <span className={cn("mt-1.5 block text-footnote font-medium", s.done ? "text-fg" : "text-fg-3")}>{s.label}</span>
          <span className="block text-caption text-fg-3 tabular-nums">{[s.date ?? (s.done ? "" : "Not yet"), s.detail].filter(Boolean).join(" · ")}</span>
        </li>
      ))}
    </ol>
  );
}
