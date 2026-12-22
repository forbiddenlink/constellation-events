import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with the Constellation team. Questions about dark sky locations, celestial events, or the marketplace? We're here to help.",
  openGraph: {
    title: "Contact the Constellation Team | Constellation",
    description: "Get in touch with the Constellation team for questions about stargazing, dark sky locations, or the marketplace.",
    images: ["/opengraph-image"]
  }
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string | string[] }>;
}) {
  const { subject } = await searchParams;
  const defaultSubject = typeof subject === "string" ? subject.slice(0, 150) : "";
  return (
    <div className="space-y-10">
      <SectionHeading
        eyebrow="Contact"
        title="Get in touch"
        subtitle="Questions, feedback, or cosmic observations to share? We'd love to hear from you."
        as="h1"
      />

      <ContactForm defaultSubject={defaultSubject} />

      <section className="about-section">
        <ul className="about-list contact-list">
          <li>
            <h3 className="eyebrow">Response Time</h3>
            <p>
              Replies are not guaranteed.
            </p>
          </li>
          <li>
            <h3 className="eyebrow">Bug Reports</h3>
            <p>
              Found a bug or issue? Include your browser, device, and steps to reproduce.
              Screenshots help us fix issues faster.
            </p>
          </li>
          <li>
            <h3 className="eyebrow">Feature Ideas</h3>
            <p>
              We love hearing what would make your stargazing experience better.
              Share your ideas and we&apos;ll consider them for future updates.
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}
