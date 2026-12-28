import { Suspense } from "react";
import { ToMeetView } from "@/components/to-meet/ToMeetView";

export const metadata = { title: "To meet" };

export default function ToMeetPage() {
  return (
    <Suspense>
      <ToMeetView />
    </Suspense>
  );
}
