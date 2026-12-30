"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { TAB } from "@/components/shell/transitions";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useShownPathname } from "@/lib/nav-pending";

const HREF = { network: "/people", to_meet: "/to-meet" } as const;
type Half = keyof typeof HREF;

/** The two halves of People: who you know, and who you want to. */
export function PeopleTabs({ value }: { value: Half }) {
  const router = useRouter();
  const path = useShownPathname();
  const shown = (Object.keys(HREF) as Half[]).find((half) => HREF[half] === path) ?? value;

  useEffect(() => {
    router.prefetch(value === "network" ? HREF.to_meet : HREF.network);
  }, [router, value]);

  return (
    <SegmentedControl
      aria-label="People"
      value={shown}
      onChange={(v) => v !== shown && router.push(HREF[v], { transitionTypes: TAB })}
      items={[
        { value: "network", label: "My network" },
        { value: "to_meet", label: "To meet" },
      ]}
      className="mt-2 w-full sm:w-72"
    />
  );
}
