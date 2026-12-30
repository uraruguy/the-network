import { Suspense } from "react";
import { PeopleList } from "@/components/people/PeopleList";
import { PeopleListSkeleton } from "@/components/skeletons";

export const metadata = { title: "People" };

export default function PeoplePage() {
  return (
    <Suspense fallback={<PeopleListSkeleton />}>
      <PeopleList />
    </Suspense>
  );
}
