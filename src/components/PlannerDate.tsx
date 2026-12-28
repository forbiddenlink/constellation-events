"use client";

import { useSyncExternalStore } from "react";

const subscribe = (refresh: () => void) => {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    timer = setTimeout(() => { refresh(); schedule(); }, midnight.getTime() - now.getTime() + 1);
  };
  const resume = () => { refresh(); schedule(); };
  schedule();
  document.addEventListener("visibilitychange", resume);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", resume);
  };
};

const getDate = () =>
  new Date().toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

// The page is prerendered, so a date in its HTML is the build's day, not the visitor's.
const getServerDate = () => null;

export default function PlannerDate() {
  const date = useSyncExternalStore(subscribe, getDate, getServerDate);

  return <span>{date ? `Tonight, ${date}` : "Tonight"}</span>;
}
