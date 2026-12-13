import { Suspense } from "react";
import Link from "next/link";
import { generateUpcomingEvents } from "@/lib/events";
import HomeNav from "@/components/home/HomeNav";
import BackPage from "@/components/home/BackPage";
import HeroLog from "@/components/home/HeroLog";
import TonightLog from "@/components/home/TonightLog";
import Ephemeris from "@/components/home/Ephemeris";
import Plate from "@/components/home/Plate";
import SkyPlate from "@/components/home/SkyPlate";
import DarkSky from "@/components/home/DarkSky";
import Passes from "@/components/home/Passes";
import "./home.css";

const SAMPLE_PLAN: Array<{ time: string; text: string }> = [
  { time: "8:30 PM", text: "Depart for your dark-sky site." },
  { time: "9:05 PM", text: "Set up telescope." },
  { time: "9:20 PM", text: "Jupiter and its moons." },
  { time: "10:15 PM", text: "Orion Nebula imaging session." }
];

/** Static ruled sheet shown while a client section resolves, so the page shell never waits on one. */
function LogFallback() {
  return <div className="log-page" aria-hidden="true" style={{ minHeight: 168 }} />;
}

function Head({ id, title, note, tag }: { id: string; title: string; note?: string; tag?: string }) {
  // Two head shapes: a ruled mono tag for the table sections, a pencil note for the rest.
  if (tag) {
    return (
      <div className="section-head section-head-ruled">
        <p className="eyebrow">{tag}</p>
        <h2 id={id} className="display-sm">
          {title}
        </h2>
      </div>
    );
  }
  return (
    <div className="section-head">
      <h2 id={id} className="display-sm">
        {title}
      </h2>
      {note && <p className="hand on-desk">{note}</p>}
    </div>
  );
}

// The page is prerendered, and skyEvents is computed from `new Date()`. Without this it freezes
// at build time and the "Coming weeks" table keeps listing events that have already passed.
export const revalidate = 3600;

export default function HomePage() {
  // Real astronomy events (server-computed, so the table works without JavaScript).
  const skyEvents = generateUpcomingEvents(undefined, new Date(), 60);

  return (
    <div className="home-root">
      <HomeNav />
      <main id="main-content">
        <section className="hero" aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-grid">
              <div className="hero-copy">
                <p className="eyebrow">Constellation field log</p>
                <h1 id="hero-h" className="display">
                  What is up tonight, and where to see it.
                </h1>
                <p className="lede">
                  Tonight&apos;s sky, an events calendar, a dark-sky finder and ISS passes. Free to use.
                </p>
                <div className="hero-cta">
                  <Link href="/planner" className="btn-lamp">
                    Plan tonight
                  </Link>
                  <Link href="/events" className="btn-line">
                    Explore events
                  </Link>
                </div>
              </div>
              <SkyPlate />
            </div>
            <div className="hero-log">
              <Suspense fallback={<LogFallback />}>
                <HeroLog />
              </Suspense>
            </div>
          </div>
        </section>

        <Suspense
          fallback={
            <section id="tonight" className="section" aria-labelledby="tonight-h">
              <div className="wrap">
                <p className="eyebrow">Tonight&apos;s log</p>
                <h2 id="tonight-h" className="display-sm">
                  Entries for tonight.
                </h2>
                <LogFallback />
              </div>
            </section>
          }
        >
          <TonightLog />
        </Suspense>

        <section className="section" id="coming" aria-labelledby="coming-h">
          <div className="wrap">
            <Head id="coming-h" title="Coming weeks." tag="Ephemeris" />
            <Ephemeris events={skyEvents} />
          </div>
        </section>

        <section className="section" id="plate" aria-labelledby="plate-h">
          <div className="wrap">
            <Head id="plate-h" title="Picture of the day." note="pinned in with corners" />
            <Suspense fallback={<LogFallback />}>
              <Plate />
            </Suspense>
          </div>
        </section>

        <section className="section" id="dark-sky" aria-labelledby="dark-h">
          <div className="wrap">
            <Head id="dark-h" title="Where it is dark." note="darker means lower" />
            <Suspense fallback={<LogFallback />}>
              <DarkSky />
            </Suspense>
          </div>
        </section>

        <section className="section" id="passes" aria-labelledby="passes-h">
          <div className="wrap">
            <Head id="passes-h" title="Passes overhead." tag="Timeline" />
            <Suspense fallback={<LogFallback />}>
              <Passes />
            </Suspense>
          </div>
        </section>

        <section className="section" id="planner" aria-labelledby="planner-h">
          <div className="wrap">
            <Head id="planner-h" title="A night, planned." note="this one is a sample" />
            <div className="log-page">
              <span className="stamp" style={{ float: "right" }}>
                Sample
              </span>
              <p className="mono">Example itinerary. Generate your own for your place and date.</p>
              <ul className="plan-lines mono" style={{ listStyle: "none" }}>
                {SAMPLE_PLAN.map((p) => (
                  <li key={p.time}>
                    <strong>{p.time}</strong>
                    <span>{p.text}</span>
                  </li>
                ))}
              </ul>
              <p style={{ margin: "16px 0 0" }}>
                <Link href="/planner" className="btn-line">
                  Generate tonight&apos;s plan
                </Link>
              </p>
            </div>
          </div>
        </section>
      </main>

      <BackPage />
    </div>
  );
}
