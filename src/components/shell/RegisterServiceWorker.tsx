"use client";
import { useSerwist } from "@serwist/next/react";
import { useOnIdle } from "@/lib/idle";

/** Registers the service worker once the page has loaded: on a first start its download of the whole app would hold up the people. */
export function RegisterServiceWorker() {
  const { serwist } = useSerwist();
  useOnIdle(() => void serwist?.register());
  return null;
}
