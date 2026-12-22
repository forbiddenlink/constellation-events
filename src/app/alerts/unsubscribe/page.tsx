import type { Metadata } from "next";
import SectionHeading from "@/components/SectionHeading";
import UnsubscribeAlerts from "@/components/UnsubscribeAlerts";

export const metadata: Metadata = {
  title: "Stop sky alerts",
  robots: { index: false },
};

export default async function UnsubscribeAlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="space-y-10">
      <SectionHeading eyebrow="Sky alerts" title="Stop sky alerts" subtitle="Turn off aurora and ISS emails for this account." as="h1" />
      <UnsubscribeAlerts token={typeof token === "string" ? token : undefined} />
    </div>
  );
}
