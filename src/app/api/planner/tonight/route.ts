import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { parseCoordinates } from "@/lib/geo";
import type { Coordinates } from "@/lib/geo";
import { config } from "@/lib/config";
import { checkRateLimit, getClientIp, RATE_LIMITS } from "@/lib/rate-limit";
import { 
  calculateMoonPhase, 
  calculateOptimalWindow,
  calculateSunMoonTimes 
} from "@/lib/astronomy";
import { getTonightEvents, getActiveMeteorShowers } from "@/lib/events";
import { getDefaultTargets, fetchObserverTable } from "@/lib/horizons";
import { fetchSkyQuality } from "@/lib/weather";
import { estimateDarkSkyScore } from "@/lib/locations";
import { getCache, setCache } from "@/lib/cache";
import { getISSPasses } from "@/lib/iss";
import * as Astronomy from "astronomy-engine";
import tzLookup from "@photostructure/tz-lookup";
import { getObservingTimes, peakDuring } from "../../sky/observing";

const PLANNER_TTL_MS = 10 * 60 * 1000;
const HORIZONS_TIMEOUT_MS = 7000;

type VisiblePlanet = {
  name: string;
  type: string;
  bestAltitude: number;
  bestTime: string;
  visible: boolean;
};

type PlannerPayload = {
  location: Coordinates;
  timeZone: string;
  date: string;
  moon: {
    phase: string;
    illumination: number;
    age: number;
    rise: Date | null;
    set: Date | null;
  };
  sun: {
    sunset: Date;
    sunrise: Date;
    astronomicalDusk: Date;
    astronomicalDawn: Date;
  };
  optimalWindow: {
    start: Date;
    end: Date;
    quality: number;
    duration: number;
  } | null;
  localDarkSkyScore: number | null;
  weather: {
    cloudCover: number;
    seeing: string;
    transparency: number;
    humidity: number;
    windSpeed: number;
    quality: number;
    source: string;
  } | null;
  visiblePlanets: VisiblePlanet[];
  tonightEvents: ReturnType<typeof getTonightEvents>;
  activeShowers: {
    name: string;
    zhr: number;
    peak: Date;
  }[];
  issPasses: {
    risetime: string;
    duration: number;
    maxAltitude: number;
    brightness: string;
  }[];
  recommendations: {
    priority: string;
    title: string;
    description: string;
    timing: string;
    startsAt?: string;
    category?: "deep-sky";
  }[];
  overallQuality: {
    score: number;
    rating: string;
    description: string;
  };
  generatedAt: string;
};

/**
 * GET /api/planner/tonight
 * 
 * Generate a comprehensive observation plan for tonight
 * Includes: optimal window, moon conditions, visible planets, events
 */
export async function GET(request: Request) {
  const rateLimit = checkRateLimit(
    `planner:${getClientIp(request)}`,
    RATE_LIMITS.externalApi
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded", retryAfterSeconds: rateLimit.retryAfterSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const coords = parseCoordinates(
    searchParams.get("lat"),
    searchParams.get("lng")
  ) ?? config.defaultLocation;
  const cacheKey = getPlannerCacheKey(coords);

  const cached = getCache<PlannerPayload>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const skyQualityPromise = fetchSkyQuality(coords.lat, coords.lng).catch(() => null);

    // Calculate moon phase and conditions
    const moonPhase = calculateMoonPhase();
    
    // Calculate optimal observation window; none where the sky never gets dark
    const hasDarkWindow = getObservingTimes(coords.lat, coords.lng).length > 0;
    const optimalWindow = hasDarkWindow ? calculateOptimalWindow(coords.lat, coords.lng) : null;
    
    // Get sun/moon times
    const sunMoonTimes = calculateSunMoonTimes(coords.lat, coords.lng);
    
    // Get tonight's special events
    const tonightEvents = getTonightEvents(coords);
    
    // Get active meteor showers
    const activeShowers = getActiveMeteorShowers();
    
    const visiblePlanetsPromise = fetchVisiblePlanets(coords);
    const issPassesPromise = getISSPasses(coords, { count: 3 }).catch(() => []);

    const [visiblePlanets, skyQuality, issPasses] = await Promise.all([
      visiblePlanetsPromise,
      skyQualityPromise,
      issPassesPromise
    ]);

    // Generate recommendations
    const recommendations: PlannerPayload["recommendations"] = [];
    
    const goodSeeing = skyQuality?.seeing === "good" || skyQuality?.seeing === "excellent";
    const deepSkyOk = goodSeeing && moonPhase.illumination < 50;

    // Moon observation recommendation
    if (hasDarkWindow && moonPhase.illumination > 20) {
      recommendations.push({
        priority: "high",
        title: `Observe the ${moonPhase.name}`,
        description: `${Math.round(moonPhase.illumination)}% illuminated. Great for lunar features.`,
        timing: "After sunset"
      });
    } else if (hasDarkWindow && deepSkyOk && (skyQuality?.cloudCover ?? 100) <= 55) {
      recommendations.push({
        priority: "high",
        title: "Dark sky advantage",
        description: "Low moonlight - perfect for deep-sky objects and galaxies.",
        timing: "All night",
        category: "deep-sky"
      });
    }
    
    // Meteor shower recommendation
    if (hasDarkWindow && activeShowers.length > 0) {
      const shower = activeShowers[0];
      recommendations.push({
        priority: "medium",
        title: `${shower.name} active`,
        description: `Peak rate: ${shower.zhr} meteors/hour. Best after midnight.`,
        timing: "After midnight"
      });
    }
    
    // Planet recommendation
    if (visiblePlanets.length > 0) {
      recommendations.push({
        priority: "medium",
        title: `${visiblePlanets.length} planet${visiblePlanets.length > 1 ? 's' : ''} visible`,
        description: visiblePlanets.map(p => p.name).join(", "),
        timing: "Check individual times"
      });
    }

    // ISS pass recommendation
    if (issPasses.length > 0) {
      const nextPass = issPasses[0];
      recommendations.push({
        priority: "high",
        title: "ISS pass tonight",
        description: `Visible for ${Math.round(nextPass.duration / 60)} minutes, reaching ${Math.round(nextPass.maxAltitude)}° altitude.`,
        timing: `${Math.round(nextPass.duration / 60)} min pass`,
        startsAt: nextPass.risetime.toISOString()
      });
    }

    if (hasDarkWindow && skyQuality) {
      if (skyQuality.cloudCover > 55) {
        recommendations.push({
          priority: "medium",
          title: "Cloud cover elevated",
          description: `${skyQuality.cloudCover}% cloud cover. Prioritize brighter targets and lunar features.`,
          timing: "Check for short clear windows"
        });
      } else if (deepSkyOk) {
        recommendations.push({
          priority: "high",
          title: "Weather supports deep-sky viewing",
          description: `${skyQuality.cloudCover}% clouds and ${skyQuality.seeing} seeing conditions right now.`,
          timing: "Use optimal window",
          category: "deep-sky"
        });
      }
    }

    const localDarkSkyScore = estimateDarkSkyScore(coords);
    const overallQuality = optimalWindow
      ? calculateOverallQuality({
          moonIllumination: moonPhase.illumination,
          windowQuality: optimalWindow.quality,
          darkSkyScore: localDarkSkyScore,
          weatherQuality: skyQuality?.quality
        })
      : { score: 0, rating: "No dark window", description: "The sky does not get dark tonight." };

    const payload: PlannerPayload = {
      location: coords,
      timeZone: tzLookup(coords.lat, coords.lng),
      date: new Date().toISOString(),
      moon: {
        phase: moonPhase.name,
        illumination: moonPhase.illumination,
        age: moonPhase.age,
        rise: sunMoonTimes.moonrise,
        set: sunMoonTimes.moonset
      },
      sun: {
        sunset: sunMoonTimes.sunset,
        sunrise: sunMoonTimes.sunrise,
        astronomicalDusk: sunMoonTimes.astronomicalDusk,
        astronomicalDawn: sunMoonTimes.astronomicalDawn
      },
      optimalWindow: optimalWindow && {
        start: optimalWindow.start,
        end: optimalWindow.end,
        quality: optimalWindow.quality,
        duration: Math.round((optimalWindow.end.getTime() - optimalWindow.start.getTime()) / (1000 * 60 * 60))
      },
      localDarkSkyScore,
      weather: skyQuality
        ? {
            cloudCover: skyQuality.cloudCover,
            seeing: skyQuality.seeing,
            transparency: skyQuality.transparency,
            humidity: skyQuality.humidity,
            windSpeed: skyQuality.windSpeed,
            quality: skyQuality.quality,
            source: skyQuality.source
          }
        : null,
      visiblePlanets,
      tonightEvents,
      activeShowers: activeShowers.map(s => ({
        name: s.name,
        zhr: s.zhr,
        peak: s.peak
      })),
      issPasses: issPasses.map(pass => ({
        risetime: pass.risetime.toISOString(),
        duration: pass.duration,
        maxAltitude: pass.maxAltitude,
        brightness: pass.brightness
      })),
      recommendations,
      overallQuality,
      generatedAt: new Date().toISOString()
    };

    setCache(cacheKey, payload, PLANNER_TTL_MS);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("planner/tonight failed", error);
    Sentry.captureException(error);
    return NextResponse.json(
      {
        error: "Failed to generate tonight plan",
        location: coords
      },
      { status: 500 }
    );
  }
}

function getPlannerCacheKey(coords: Coordinates) {
  // Round coordinates to increase cache reuse for nearby users.
  return `planner-tonight:${coords.lat.toFixed(2)}:${coords.lng.toFixed(2)}`;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeout);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeout);
        reject(error);
      });
  });
}

async function fetchVisiblePlanets(coords: Coordinates): Promise<VisiblePlanet[]> {
  const targets = getDefaultTargets().filter((target) => target.type === "Planet");
  const times = getObservingTimes(coords.lat, coords.lng);
  if (times.length === 0) return [];
  // Horizons labels are truncated to the minute, so allow one minute before "now".
  const windowStart = times[0].getTime() - 60 * 1000;
  const windowEnd = times[times.length - 1].getTime();
  // The table starts now; reach far enough to cover the whole window.
  const windowHours = Math.max(1, Math.ceil((windowEnd - Date.now()) / (60 * 60 * 1000)));
  const planetData = await Promise.all(
    targets.map(async (target) => {
      try {
        const table = await withTimeout(
          fetchObserverTable(target, coords, windowHours),
          HORIZONS_TIMEOUT_MS
        );
        // Only samples inside the dark observing window count towards the peak.
        const points = table.filter((point) => {
          const time = Date.parse(point.timeISO ?? "");
          return time >= windowStart && time <= windowEnd;
        });
        if (points.length === 0) return computeVisiblePlanet(target, coords);

        const best = points.reduce(
          (max, point) => (point.elevation > max.elevation ? point : max),
          points[0]
        );

        // ISO UTC instant, not JPL's raw "2026-Sep-27 16:57" UT label — the
        // client formats it in the viewer's own local timezone.
        return toVisiblePlanet(target, best.elevation, best.timeISO!);
      } catch (error) {
        console.error(`planner/tonight: Horizons failed for ${target.name}`, error);
        Sentry.captureException(error);
        return computeVisiblePlanet(target, coords);
      }
    })
  );

  return planetData.filter((planet): planet is VisiblePlanet => Boolean(planet));
}

/** celestial-engine fallback for a planet Horizons could not supply. */
function computeVisiblePlanet(
  target: ReturnType<typeof getDefaultTargets>[number],
  coords: Coordinates
): VisiblePlanet | null {
  const times = getObservingTimes(coords.lat, coords.lng);
  const body = Astronomy.Body[target.name as keyof typeof Astronomy.Body];
  const peak = peakDuring(body, coords.lat, coords.lng, times);
  return toVisiblePlanet(target, peak.altitude, peak.time.toISOString());
}

function toVisiblePlanet(
  target: ReturnType<typeof getDefaultTargets>[number],
  altitude: number,
  bestTime: string
): VisiblePlanet | null {
  if (altitude <= 15) return null;
  return {
    name: target.name,
    type: target.type,
    bestAltitude: Math.round(altitude),
    bestTime,
    visible: true
  };
}

/**
 * Calculate overall tonight quality score
 */
function calculateOverallQuality(params: {
  moonIllumination: number;
  windowQuality: number;
  darkSkyScore: number | null;
  weatherQuality?: number;
}): {
  score: number;
  rating: string;
  description: string;
} {
  const weather = params.weatherQuality ?? 65;
  const score = Math.round(
    params.windowQuality * 0.35 +
      (100 - params.moonIllumination) * 0.25 +
      weather * 0.25 +
      (params.darkSkyScore ?? 65) * 0.15
  );
  
  let rating: string;
  let description: string;
  
  if (score >= 85) {
    rating = "Exceptional";
    description = "Outstanding conditions for all types of observation";
  } else if (score >= 70) {
    rating = "Excellent";
    description = "Great conditions for most celestial objects";
  } else if (score >= 55) {
    rating = "Good";
    description = "Favorable conditions for bright objects";
  } else if (score >= 40) {
    rating = "Fair";
    description = "Challenging but still worthwhile";
  } else {
    rating = "Poor";
    description = "Consider observing brighter objects only";
  }
  
  return { score, rating, description };
}
