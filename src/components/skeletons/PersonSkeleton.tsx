import { PageHeader } from "@/components/shell/PageHeader";
import { Bar, SkeletonRegion } from "./parts";

/** A person's profile while it loads, on the same lines as the page itself, so nothing jumps. */
export function PersonSkeleton() {
  return (
    <div className="mx-auto max-lg:max-w-2xl">
      <PageHeader display="inline" title={<span className="sr-only">Loading person</span>} back={{ href: "/people", label: "People" }} />
      <SkeletonRegion label="Loading person" className="-mt-2">
        <div className="flex items-center gap-4 pt-1 lg:gap-6 lg:pt-3">
          <Bar className="size-24 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Bar className="h-7 w-44 max-w-full" />
            <Bar className="h-3.5 w-32" />
            <Bar className="h-3.5 w-24" />
          </div>
        </div>
        <Bar className="mt-4 h-6 w-20" />
        <Bar className="mt-4 h-[69px] w-full lg:max-w-md" />
        <div className="mt-5 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(264px,32%,336px)] lg:items-start lg:gap-8">
          <PersonBodySkeleton />
          <div className="surface hidden space-y-6 rounded-lg p-4 lg:block">
            <Bar className="w-3/5" />
            <Bar className="w-4/5" />
            <Bar className="w-2/5" />
          </div>
        </div>
      </SkeletonRegion>
    </div>
  );
}

/** Below the actions, while the details load: the next follow-up when there is one, then notes. */
export function PersonBodySkeleton({ followUp }: { followUp?: boolean }) {
  return (
    <div className="ui-skeleton-reveal min-w-0" aria-hidden>
      {followUp && (
        <div className="surface mb-5 flex h-[68px] items-center gap-3 rounded-lg px-4">
          <Bar className="size-6 shrink-0" />
          <div className="flex-1 space-y-2">
            <Bar className="w-3/5" />
            <Bar className="h-3 w-16" />
          </div>
        </div>
      )}
      <div className="space-y-3">
        <div className="flex h-[25px] items-center px-1">
          <Bar className="h-4 w-16" />
        </div>
        <div className="surface flex h-14 items-center gap-3 rounded-lg px-3">
          <Bar className="size-8 shrink-0" />
          <Bar className="w-2/5" />
        </div>
        <NotesSkeleton />
      </div>
    </div>
  );
}

export function NotesSkeleton() {
  return (
    <div role="status" aria-label="Loading notes" className="ui-skeleton-reveal surface overflow-hidden rounded-lg">
      {["62%", "78%", "54%"].map((width) => (
        <div key={width} className="space-y-2.5 border-b-[0.5px] border-separator px-4 py-4 last:border-b-0">
          <Bar className="h-2.5 w-20" />
          <Bar style={{ width }} />
          <Bar className="h-3 w-[88%]" />
        </div>
      ))}
    </div>
  );
}
