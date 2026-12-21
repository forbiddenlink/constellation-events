"use client";

import { useEffect, useState } from "react";
import EventCard from "@/components/EventCard";
import LoadingSpinner from "@/components/LoadingSpinner";
import type { AstronomyEvent } from "@/lib/events";
import useGeolocation from "@/hooks/useGeolocation";

type EventsResponse = {
  events: AstronomyEvent[];
  location: { lat: number; lng: number } | null;
  generatedAt: string;
};

const FILTER_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Meteor showers", value: "meteor" },
  { label: "Planets", value: "planet" },
  { label: "Lunar", value: "lunar" },
  { label: "Deep sky", value: "deep-sky" },
  { label: "Conjunctions", value: "conjunction" },
];

function matchesFilter(event: AstronomyEvent, filter: string): boolean {
  if (filter === "all") return true;
  const type = (event.type ?? event.title).toLowerCase();
  switch (filter) {
    case "meteor":
      return type.includes("meteor") || type.includes("shower");
    case "planet":
      return type.includes("planet") || type.includes("venus") || type.includes("mars") || type.includes("jupiter") || type.includes("saturn") || type.includes("mercury");
    case "lunar":
      return type.includes("moon") || type.includes("lunar") || type.includes("eclipse");
    case "deep-sky":
      return type.includes("deep") || type.includes("nebula") || type.includes("galaxy") || type.includes("cluster");
    case "conjunction":
      return type.includes("conjunction") || type.includes("alignment") || type.includes("appulse");
    default:
      return true;
  }
}

export default function EventsFeedWithFilters() {
  const [data, setData] = useState<EventsResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error" | "blocked">("loading");
  const [attempt, setAttempt] = useState(0);
  const [activeFilter, setActiveFilter] = useState("all");
  const geo = useGeolocation();

  useEffect(() => {
    setStatus("loading");
    const params = new URLSearchParams();
    if (geo.status === "ready" && geo.lat !== null && geo.lng !== null) {
      params.set("lat", geo.lat.toFixed(4));
      params.set("lng", geo.lng.toFixed(4));
    }

    fetch(`/api/events?${params.toString()}`)
      .then((res) => {
        if (res.status === 403) {
          setStatus("blocked");
          return null;
        }
        if (!res.ok) throw new Error(`Events request failed: ${res.status}`);
        return res.json();
      })
      .then((payload: EventsResponse | null) => {
        if (!payload) return;
        setData(payload);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, [geo.status, geo.lat, geo.lng, attempt]);

  const allEvents = data?.events ?? [];
  const filtered = allEvents.filter((e) => matchesFilter(e, activeFilter));

  return (
    <>
      {/* Filter bar */}
      <div className="glass rounded-3xl p-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-starlight/50">Filters</div>
            <div className="mt-4 flex flex-wrap gap-3">
              {FILTER_OPTIONS.map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setActiveFilter(filter.value)}
                  className={`rounded-full border px-4 py-2 text-xs transition-[background-color,border-color,color] ${
                    activeFilter === filter.value
                      ? "border-aurora text-aurora bg-aurora/10"
                      : "border-white/10 text-starlight/70 hover:border-white/20 hover:text-starlight"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
          {status !== "error" && status !== "blocked" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm text-starlight/70">
                Scores reflect moonlight and event strength, not your location.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Feed */}
      {status === "loading" && <LoadingSpinner message="Loading upcoming events..." />}

      {status === "error" && (
        <div className="glass rounded-3xl p-8 text-center">
          <div className="text-ember">Events unavailable right now</div>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="button-ghost mt-4">
            Retry
          </button>
        </div>
      )}

      {status === "blocked" && (
        <div className="glass rounded-3xl p-8 text-center" role="status">
          <div className="text-starlight">Event data could not be loaded</div>
          <p className="mt-2 text-sm text-starlight/70">
            The events service refused this request (HTTP 403), which is what its bot protection returns for traffic it blocks. Nothing is listed because the request was refused, not because no events are upcoming.
          </p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="button-ghost mt-4">
            Retry
          </button>
        </div>
      )}

      {status === "ready" && filtered.length === 0 && (
        <div className="glass rounded-3xl p-8 text-center">
          <div className="text-starlight/70">
            {activeFilter === "all"
              ? "No upcoming events found"
              : `No ${FILTER_OPTIONS.find((f) => f.value === activeFilter)?.label.toLowerCase() ?? ""} events found`}
          </div>
          {activeFilter !== "all" && (
            <button
              onClick={() => setActiveFilter("all")}
              className="mt-3 text-xs text-aurora hover:underline"
            >
              Clear filter
            </button>
          )}
        </div>
      )}

      {status === "ready" && filtered.length > 0 && (
        <>
          <div className="mb-4 flex items-center justify-between text-xs text-starlight/50">
            <span>
              Showing {filtered.length} {activeFilter !== "all" ? "filtered " : ""}event{filtered.length !== 1 ? "s" : ""}
            </span>
            {data?.generatedAt && (
              <span>Updated {new Date(data.generatedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
            )}
          </div>
          <div className="field-rows">
            {filtered.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
