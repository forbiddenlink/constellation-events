"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { scrubUrl } from "@/lib/telemetry-scrub";

export function scrubTelemetryEvent<T extends { url: string }>(event: T): T {
  return { ...event, url: scrubUrl(event.url) };
}

export default function Telemetry() {
  return (
    <>
      <Analytics beforeSend={scrubTelemetryEvent} />
      <SpeedInsights beforeSend={scrubTelemetryEvent} />
    </>
  );
}
