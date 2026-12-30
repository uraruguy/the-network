import { PeopleTabs } from "@/components/to-meet/PeopleTabs";
import { Bar, ListSkeleton, SkeletonRegion } from "./parts";

/**
 * People list while the index loads, in the page's own metrics: title, tabs, search field, facet pills
 * (from `sm` up) and 64px rows. In-page: `<PeopleListSkeleton header={false} />` for the rows alone.
 */
export function PeopleListSkeleton({ header = true, rows = 10 }: { header?: boolean; rows?: number }) {
  return (
    <>
      {header && (
        <>
          <h1 className="flex h-11 items-center text-title1 text-fg sm:text-large-title">People</h1>
          <PeopleTabs value="network" />
          <div aria-hidden className="pt-2 pb-2">
            <div className="surface mr-[98px] h-12 rounded-md sm:mr-[104px]" />
            <div className="flex gap-1.5 pt-2 max-sm:hidden">
              {[96, 88, 94, 68, 68].map((width, i) => (
                <Bar key={i} className="h-8 rounded-full" style={{ width }} />
              ))}
            </div>
          </div>
        </>
      )}
      <SkeletonRegion label="Loading people">
        <ListSkeleton rows={rows} className="mt-2" />
      </SkeletonRegion>
    </>
  );
}
