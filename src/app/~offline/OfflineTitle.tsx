"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/** This page also stands in when the server doesn't answer although there is a connection. */
export function OfflineTitle() {
  const online = useSyncExternalStore(never, () => navigator.onLine, () => false);
  return online ? "The server isn’t answering" : "You’re offline";
}
