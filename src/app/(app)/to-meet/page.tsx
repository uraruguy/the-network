import { Suspense } from "react";
import { ToMeetSkeleton } from "@/components/skeletons";
import { ToMeetView } from "@/components/to-meet/ToMeetView";

export const metadata = { title: "To meet" };

export default function ToMeetPage() {
  return (
    <Suspense fallback={<ToMeetSkeleton />}>
      <ToMeetView />
    </Suspense>
  );
}
