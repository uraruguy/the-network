import { PeopleTabs } from "@/components/to-meet/PeopleTabs";
import { Bar, ListSkeleton, SectionTitleSkeleton, SkeletonRegion } from "./parts";

/** To meet while the page or its people load. In-page: `<ToMeetSkeleton header={false} />` for all under the tabs. */
export function ToMeetSkeleton({ header = true }: { header?: boolean }) {
  return (
    <>
      {header && (
        <>
          <h1 className="flex h-11 items-center text-title1 text-fg sm:text-large-title">People</h1>
          <PeopleTabs value="to_meet" />
        </>
      )}
      <SkeletonRegion label="Loading people to meet">
        <div className="mt-3 flex h-11 items-center gap-2">
          {[40, 112, 100, 92].map((width) => (
            <Bar key={width} className="h-8" style={{ width }} />
          ))}
        </div>
        <SectionTitleSkeleton className="mt-7 mb-2.5" />
        <ListSkeleton rows={5} />
      </SkeletonRegion>
    </>
  );
}
