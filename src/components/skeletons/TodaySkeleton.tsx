import { Bar, ListSkeleton, SkeletonRegion } from "./parts";

/** Home while its page loads: greeting, search field, recent people, then the lists. */
export function TodaySkeleton() {
  return (
    <SkeletonRegion label="Loading Home">
      <div className="flex flex-col gap-2.5 pt-1 pb-5 lg:items-center lg:pt-[7vh] lg:pb-7">
        <Bar className="h-3.5 w-32" />
        <Bar className="h-7 w-56" />
        <Bar className="h-3.5 w-40" />
      </div>
      <div className="surface mx-auto h-[58px] w-full max-w-[640px] rounded-lg" />
      <div className="mt-6 flex gap-4 overflow-hidden lg:justify-center">
        {Array.from({ length: 8 }, (_, i) => (
          <Bar key={i} className="size-[58px] shrink-0 rounded-full" />
        ))}
      </div>
      <div className="mt-16 grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:gap-10">
        <ListSkeleton rows={3} />
        <ListSkeleton rows={4} avatar={false} />
      </div>
    </SkeletonRegion>
  );
}
