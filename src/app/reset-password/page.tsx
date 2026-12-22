import type { Metadata } from "next";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import SectionHeading from "@/components/SectionHeading";

export const metadata: Metadata = {
  title: "Reset password",
  robots: { index: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[]; error?: string | string[] }>;
}) {
  const { token, error } = await searchParams;
  return (
    <div className="space-y-10">
      <SectionHeading
        eyebrow="Account"
        title="Reset your password"
        subtitle="We email you a link to choose a new one."
        as="h1"
      />
      <ResetPasswordForm
        token={typeof token === "string" ? token : undefined}
        error={typeof error === "string" ? error : undefined}
      />
    </div>
  );
}
