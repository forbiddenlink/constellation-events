import * as Astronomy from "astronomy-engine";
import { getBodyPosition } from "@/lib/celestial-engine";

const STEP_MS = 30 * 60 * 1000;
const STEPS_PER_DAY = 48;
/** Civil dusk: from here on the bright planets can be picked out. */
const DARK_SUN_ALTITUDE = -6;

/**
 * Sample instants for the night being planned: from now if it is already dark,
 * otherwise from the next dusk, until dawn. Where the sun never gets low enough
 * (polar day) the only sample is now.
 */
export function getObservingTimes(lat: number, lng: number, now: Date = new Date()): Date[] {
  const isDark = (time: Date) =>
    getBodyPosition(Astronomy.Body.Sun, lat, lng, time).altitude < DARK_SUN_ALTITUDE;
  const at = (step: number) => new Date(now.getTime() + step * STEP_MS);

  let step = 0;
  while (step < STEPS_PER_DAY && !isDark(at(step))) step += 1;

  const times: Date[] = [];
  while (times.length < STEPS_PER_DAY && isDark(at(step))) {
    times.push(at(step));
    step += 1;
  }

  return times.length > 0 ? times : [now];
}

/** Highest position a body reaches across the sampled instants. */
export function peakDuring(body: Astronomy.Body, lat: number, lng: number, times: Date[]) {
  return times
    .map((time) => ({ time, altitude: getBodyPosition(body, lat, lng, time).altitude }))
    .reduce((max, sample) => (sample.altitude > max.altitude ? sample : max));
}
