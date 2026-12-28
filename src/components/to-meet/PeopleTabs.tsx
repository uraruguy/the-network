"use client";
import { useRouter } from "next/navigation";
import { TAB } from "@/components/shell/transitions";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

const HREF = { network: "/people", to_meet: "/to-meet" } as const;

/** The two halves of People: who you know, and who you want to. */
export function PeopleTabs({ value }: { value: keyof typeof HREF }) {
  const router = useRouter();
  return (
    <SegmentedControl
      aria-label="People"
      value={value}
      onChange={(v) => v !== value && router.push(HREF[v], { transitionTypes: TAB })}
      items={[
        { value: "network", label: "My network" },
        { value: "to_meet", label: "To meet" },
      ]}
      className="mt-2 w-full sm:w-72"
    />
  );
}
