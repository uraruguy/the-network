"use client";
import { startOfDay } from "date-fns";
import { useSyncExternalStore } from "react";
import { minuteClock } from "@/lib/clock";

const today = () => startOfDay(minuteClock.getSnapshot()).getTime();

/** Local midnight (epoch ms): for labels that only change with the day, so lists skip the minute ticks. */
export const useToday = () => useSyncExternalStore(minuteClock.subscribe, today, today);
