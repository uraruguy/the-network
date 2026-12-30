"use client";
import Link from "next/link";
import { TAB } from "@/components/shell/transitions";
import { ApproachList } from "@/components/to-meet/ApproachList";
import { useApproachActions } from "@/components/to-meet/useApproachActions";
import { useApproachPlan } from "@/lib/queries/to-meet";
import { Section } from "./Section";

/** Who to approach today, exactly as in the morning e-mail. Nothing on days without anyone. */
export function ToApproach() {
  const { plan, today } = useApproachPlan();
  const { actions, sheets } = useApproachActions();
  const rows = plan.filter((a) => a.step === "today");
  return (
    <>
      {rows.length > 0 && (
        <Section
          id="approach"
          title="To approach"
          count={rows.length}
          className="mb-8"
          action={
            <Link href="/to-meet" transitionTypes={TAB} className="hit-44 rounded-xs font-medium text-accent-text">
              See all
            </Link>
          }
        >
          <ApproachList rows={rows} today={today} actions={actions} />
        </Section>
      )}
      {sheets}
    </>
  );
}
