"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { navigationArrived, usePendingPathname } from "@/lib/nav-pending";

/** A thin bar along the top while a page takes longer than a moment to arrive. */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const waiting = usePendingPathname() !== null;
  useEffect(() => navigationArrived(pathname, search), [pathname, search]);
  return <div aria-hidden className="nav-progress" data-on={waiting ? "" : undefined} />;
}
