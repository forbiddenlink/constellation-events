"use client";

import { useEffect, useState } from "react";
import useGeolocation from "@/hooks/useGeolocation";
import { formatPlaceTime } from "@/lib/place-time";
import { PLATE_RADIUS, polarPoint, type SkyPlot } from "@/lib/sky-plot";

const LAS_VEGAS = { lat: 36.1147, lng: -115.1728 };
const CARDINALS: Array<{ label: string; az: number }> = [
  { label: "N", az: 0 },
  { label: "E", az: 90 },
  { label: "S", az: 180 },
  { label: "W", az: 270 }
];
const RINGS = [30, 60];

/** Moon disc with the lit part as a path, so the phase reads without an image. */
function moonPath(phase: number, r: number): string {
  const waxing = phase < 0.5;
  const k = Math.cos(phase * 2 * Math.PI); // 1 new .. -1 full
  const rx = Math.abs(k) * r;
  const outer = waxing ? 0 : 1;
  const inner = (k > 0) === waxing ? 0 : 1;
  return `M 0 ${-r} A ${r} ${r} 0 0 ${1 - outer} 0 ${r} A ${rx} ${r} 0 0 ${inner} 0 ${-r} Z`;
}

function compass(az: number): string {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8];
}

/**
 * The polar plate: tonight's sky as an alt-azimuth chart. Horizon is the outer
 * ring, zenith the centre. Bodies are placed from astronomy-engine by
 * /api/sky/plot; the amber tick on the ring is the bearing to the best dark site.
 */
export default function SkyPlate() {
  const geo = useGeolocation();
  const [plot, setPlot] = useState<(SkyPlot & { timeZone?: string }) | null>(null);
  const [failed, setFailed] = useState(false);
  const lat = geo.status === "ready" && geo.lat !== null ? geo.lat : LAS_VEGAS.lat;
  const lng = geo.status === "ready" && geo.lng !== null ? geo.lng : LAS_VEGAS.lng;

  useEffect(() => {
    let live = true;
    fetch(`/api/sky/plot?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}`)
      .then((res) => {
        if (!res.ok) throw new Error("plot failed");
        return res.json() as Promise<SkyPlot & { timeZone?: string }>;
      })
      .then((d) => {
        if (live) {
          setPlot(d);
          setFailed(false);
        }
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [lat, lng]);

  const R = PLATE_RADIUS;
  const up = plot?.bodies.filter((b) => b.up) ?? [];
  const down = plot?.bodies.filter((b) => !b.up) ?? [];
  const moon = plot?.bodies.find((b) => b.id === "moon");
  const site = plot?.site ?? null;
  const siteTick = site ? polarPoint(0, site.bearing, R) : null;
  // Nudge a label down when an earlier body sits close, so Saturn and Neptune never overprint.
  const labelDy = (i: number) =>
    up.slice(0, i).some((o) => Math.hypot(o.x - up[i].x, o.y - up[i].y) < 16)
      ? 11 * up.slice(0, i).filter((o) => Math.hypot(o.x - up[i].x, o.y - up[i].y) < 16).length
      : 0;

  const summary = plot
    ? `Sky plate for ${geo.status === "ready" ? "your location" : "Las Vegas"}. ${
        up.length
          ? `Above the horizon: ${up.map((b) => `${b.name} at ${Math.round(b.altitude)} degrees, ${compass(b.azimuth)}`).join("; ")}.`
          : "Nothing from the list is above the horizon."
      } ${site ? `Best dark-sky site: ${site.name}, ${site.distanceMi} miles, bearing ${Math.round(site.bearing)} degrees.` : "No known dark-sky site within 500 km."}`
    : "Sky plate loading.";

  return (
    <figure className="skyplate">
      <svg viewBox="-128 -128 256 256" role="img" aria-label={summary} className="skyplate-svg">
        <circle r={R} className="sp-horizon" />
        {RINGS.map((alt) => (
          <circle key={alt} r={(R * (90 - alt)) / 90} className="sp-ring" />
        ))}
        <path d={`M ${-R} 0 H ${R} M 0 ${-R} V ${R}`} className="sp-ring" />
        {Array.from({ length: 36 }, (_, i) => {
          const major = i % 3 === 0;
          const a = (i * 10 * Math.PI) / 180;
          const r2 = R + (major ? 7 : 4);
          // Rounded: raw Math.sin/cos floats serialize differently on server and client and trip hydration.
          const f = (n: number) => Math.round(n * 100) / 100;
          return (
            <line
              key={i}
              x1={f(-R * Math.sin(a))}
              y1={f(-R * Math.cos(a))}
              x2={f(-r2 * Math.sin(a))}
              y2={f(-r2 * Math.cos(a))}
              className="sp-tick"
            />
          );
        })}
        {CARDINALS.map((c) => {
          const p = polarPoint(0, c.az, R + 18);
          return (
            <text key={c.label} x={p.x} y={p.y} className="sp-card" textAnchor="middle" dominantBaseline="central">
              {c.label}
            </text>
          );
        })}

        {siteTick && site && (
          <g>
            <line x1={0} y1={0} x2={siteTick.x} y2={siteTick.y} className="sp-bearing" />
            <rect
              x={siteTick.x - 4.5}
              y={siteTick.y - 4.5}
              width={9}
              height={9}
              className="sp-site"
              transform={`rotate(45 ${siteTick.x} ${siteTick.y})`}
            />
            <text x={siteTick.x + 10} y={siteTick.y + 9} className="sp-label sp-site-label">
              {site.name.replace(/ National Park| State Park| Canyon/, "")}
            </text>
          </g>
        )}

        {up.map((b, i) => (
          <g
            key={b.id}
            className="sp-body"
            style={{ ["--x" as string]: `${b.x}px`, ["--y" as string]: `${b.y}px`, ["--d" as string]: `${i * 40}ms` }}
          >
            {b.id === "moon" && plot ? (
              <g>
                <circle r={9} className="sp-moon-dark" />
                <path d={moonPath(plot.moon.phase, 9)} className="sp-moon-lit" />
              </g>
            ) : (
              <circle r={4.5} className="sp-planet" />
            )}
            <text x={12} y={labelDy(i)} className="sp-label" dominantBaseline="central">
              {b.symbol} {b.name}
            </text>
          </g>
        ))}
      </svg>

      <figcaption className="skyplate-cap">
        <p className="eyebrow">
          Sky plate, {geo.status === "ready" ? "your sky" : "Las Vegas"},{" "}
          {plot?.mode === "dusk"
            ? `tonight at ${formatPlaceTime(new Date(plot.at), plot.timeZone)}`
            : "now"}
        </p>
        {failed && <p className="mono">Positions unavailable right now.</p>}
        {plot && (
          <ul className="skyplate-list mono">
            {moon && (
              <li>
                {plot.moon.name}, {Math.round(plot.moon.illumination)}% lit{moon.up ? `, ${Math.round(moon.altitude)} deg ${compass(moon.azimuth)}` : ", below the horizon"}
              </li>
            )}
            {up.some((b) => b.id !== "moon") && (
              <li>
                Up now:{" "}
                {up
                  .filter((b) => b.id !== "moon")
                  .map((b) => `${b.name} ${Math.round(b.altitude)}\u00B0 ${compass(b.azimuth)}`)
                  .join(", ")}
              </li>
            )}
            {down.length > 0 && <li className="dim">Below the horizon: {down.filter((b) => b.id !== "moon").map((b) => b.name).join(", ")}</li>}
            <li className="site">
              {site
                ? `Darkest sky near you: ${site.name}, ${site.distanceMi} mi toward ${compass(site.bearing)} (${Math.round(site.bearing)} deg)`
                : "No known dark-sky site within 500 km."}
            </li>
          </ul>
        )}
      </figcaption>
    </figure>
  );
}
