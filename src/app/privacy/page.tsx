import type { Metadata } from "next";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Learn how Constellation collects, uses, and protects your data. Our commitment to your privacy while tracking celestial events and finding dark skies.",
  openGraph: {
    title: "Privacy Policy | Constellation",
    description: "Learn how Constellation collects, uses, and protects your data while helping you explore the night sky.",
    images: ["/opengraph-image"]
  }
};

export default function PrivacyPage() {
  return (
    <div className="space-y-10">
      <SectionHeading
        eyebrow="Legal"
        title="Privacy Policy"
        subtitle="How we handle your data while helping you navigate the cosmos."
        as="h1"
      />

      <div>
        <section className="about-section">
          <h2>Data collection</h2>
          <ul className="about-list">
            <li>
              <h3>Location</h3>
              <p>
                If you allow location access, or pick a city, we use your coordinates to work out sky, weather, satellite and dark-sky site results. They are sent to our server and to the services listed below. We do not save them to your account, except for sky alerts: if you turn them on, we save the place you chose, rounded to about 1 km, so we can check the sky there. We delete it when you turn every alert off, unsubscribe, or delete your account.
              </p>
            </li>
            <li>
              <h3>Accounts</h3>
              <p>
                If you create an account, we store your name, email address and a hashed password. Sign-in records can also include your IP address and browser details. We email you to confirm your address and when you ask to reset your password.
              </p>
            </li>
            <li>
              <h3>Contact messages</h3>
              <p>
                When you use the contact form, we email your name, address, subject and message to our inbox so we can reply. We do not store them on the site.
              </p>
            </li>
            <li>
              <h3>Marketplace listings</h3>
              <p>
                We store the title, tag, category, condition, price, city, shipping choice, description and photo you submit, linked to your account. Approved listings are shown publicly. Photos are stored in Cloudflare R2 at a public web address.
              </p>
            </li>
            <li>
              <h3>Error reports</h3>
              <p>
                We use Sentry to record errors and performance timing. A report can include the page address, browser details and recent actions such as clicks and network requests. Request addresses can contain your coordinates.
              </p>
            </li>
            <li>
              <h3>Analytics</h3>
              <p>
                We use Vercel Analytics and Vercel Speed Insights to measure page views, page speed and general device information.
              </p>
            </li>
            <li>
              <h3>Browser storage</h3>
              <p>
                Your night mode setting and an approximate location (rounded to about 1 km) are saved in your browser.
              </p>
            </li>
          </ul>
        </section>

        <section className="about-section">
          <h2>Cookies</h2>
          <p>
            If you sign in, we set a cookie to keep you signed in. Third-party services such as the map or an embedded video may set their own cookies or browser storage.
          </p>
        </section>

        <section className="about-section">
          <h2>Third-party services</h2>
          <ul className="about-list">
            <li>
              <h3>Neon</h3>
              <p>
                Hosts the database that holds accounts, sessions and marketplace listings.
              </p>
            </li>
            <li>
              <h3>Resend</h3>
              <p>
                Delivers contact form messages, account emails and sky alerts, so it receives the addresses and text of those emails.
              </p>
            </li>
            <li>
              <h3>Vercel</h3>
              <p>
                Hosting, analytics and speed measurement. Like any web host, it receives your IP address and the addresses you request.
              </p>
            </li>
            <li>
              <h3>City search (Open-Meteo)</h3>
              <p>
                What you type in the city search box is sent from your browser to Open-Meteo.
              </p>
            </li>
            <li>
              <h3>Sky and weather data</h3>
              <p>
                Coordinates are sent to JPL Horizons for planet positions and to OpenWeather or Open-Meteo for weather. If satellite pass data has to come from N2YO, they are sent there too.
              </p>
            </li>
            <li>
              <h3>Mapbox</h3>
              <p>
                Draws the maps. It receives your IP address and the map area you view, which may be centered on your location, and may collect its own usage data.
              </p>
            </li>
            <li>
              <h3>NASA</h3>
              <p>
                Astronomy Picture of the Day. We do not send NASA any personal data. If the picture is a video, it plays from the site that hosts it, such as YouTube.
              </p>
            </li>
          </ul>
        </section>

        <section className="about-section">
          <h2>Your rights</h2>
          <ul className="about-list">
            <li>
              <p>Ask for a copy of the personal data we hold about you</p>
            </li>
            <li>
              <p>Request deletion of your data</p>
            </li>
            <li>
              <p>Block analytics with a content blocker in your browser</p>
            </li>
            <li>
              <p>Disable location services or clear stored data in your browser at any time</p>
            </li>
          </ul>
        </section>

        <section className="about-section">
          <h2>Contact</h2>
          <p>
            For privacy inquiries or data requests, use the{" "}
            <Link href="/contact">contact form</Link>.
          </p>
        </section>

        <p className="mono" style={{ borderTop: "1px solid var(--hair)", paddingTop: 24 }}>
          Last updated: December 21, 2026
        </p>
      </div>
    </div>
  );
}
