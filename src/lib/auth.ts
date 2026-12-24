import { betterAuth } from "better-auth";
import { after } from "next/server";
import { isEmailConfigured, sendEmail, type OutgoingEmail } from "@/lib/email";
import { renderEmailHtml } from "@/lib/email-layout";
import { getDbPool } from "@/lib/db";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import { getProductionOrigins } from "@/lib/site-url";

// Shared across instances through the database-backed limiter, so the reset
// and verification endpoints cannot flood an inbox or burn the sending quota.
// Checked in order and stopped at the first refusal: a client over its limit
// never spends a recipient's allowance. The strict per-recipient limit is keyed
// on the client too, so one client cannot lock the owner out; a higher
// recipient-wide ceiling still caps a distributed flood.
const HOUR = 60 * 60 * 1000;
const AUTH_EMAIL_LIMITS = {
  client: { limit: 10, windowMs: HOUR },
  recipientFromClient: { limit: 3, windowMs: HOUR },
  recipient: { limit: 10, windowMs: HOUR },
};

type AuthEmailKind = "reset" | "verify";

async function sendIfAllowed(kind: AuthEmailKind, email: OutgoingEmail, request?: Request): Promise<void> {
  const to = `auth-email:${kind}:to:${email.to.trim().toLowerCase()}`;
  const ip = request ? getClientIp(request) : null;
  const checks: Array<[string, { limit: number; windowMs: number }]> = ip
    ? [
        [`auth-email:ip:${ip}`, AUTH_EMAIL_LIMITS.client],
        [`${to}:ip:${ip}`, AUTH_EMAIL_LIMITS.recipientFromClient],
        [to, AUTH_EMAIL_LIMITS.recipient],
      ]
    : [[to, AUTH_EMAIL_LIMITS.recipient]];
  for (const [key, limit] of checks) {
    const result = await checkSharedRateLimit(key, limit);
    if (!result.allowed) {
      console.warn("[auth] account email rate limited");
      return;
    }
  }
  await sendEmail(email);
}

// Send after the response so the reply time does not reveal whether an
// account exists. Outside a request (tests, scripts) send directly.
function sendInBackground(kind: AuthEmailKind, email: OutgoingEmail, request?: Request): void {
  try {
    after(() => sendIfAllowed(kind, email, request));
  } catch {
    void sendIfAllowed(kind, email, request);
  }
}

export const auth = betterAuth({
  database: getDbPool(),
  // baseURL (BETTER_AUTH_URL) is one host; the site is also served on the
  // production domain and per-deployment hosts, so sign-in must accept those.
  trustedOrigins: getProductionOrigins(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // Without a mail provider nobody could verify, so only require it when
    // email can actually be sent.
    requireEmailVerification: isEmailConfigured(),
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }, request) => {
      sendInBackground("reset", {
        to: user.email,
        subject: "Reset your Constellation password",
        text: `Someone asked to reset the password for this account.\n\nSet a new password: ${url}\n\nThe link expires in one hour. If you did not ask for this, ignore this email.`,
        html: renderEmailHtml({
          preheader: "The link works for one hour.",
          heading: "Reset your password",
          paragraphs: ["Someone asked to reset the password for this Constellation account."],
          button: { label: "Set a new password", url },
          after: ["The link expires in one hour. If you did not ask for this, ignore this email."],
        }),
      }, request);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    // Confirming does not sign anyone in: whoever signs in must know the
    // password. If someone else registered this address, the owner uses
    // password reset, which replaces that password and signs out its sessions.
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }, request) => {
      sendInBackground("verify", {
        to: user.email,
        subject: "Confirm your Constellation email",
        text: `Confirm this address to finish setting up your Constellation account: ${url}\n\nA password was chosen when the account was created. If you did not create it, do not confirm. To take over the address, use "Forgot password?" on the sign-in form instead.`,
        html: renderEmailHtml({
          preheader: "One step left to finish setting up your account.",
          heading: "Confirm your email",
          paragraphs: ["Confirm this address to finish setting up your Constellation account."],
          button: { label: "Confirm email", url },
          after: [
            'A password was chosen when the account was created. If you did not create it, do not confirm. To take over the address, use "Forgot password?" on the sign-in form instead.',
          ],
        }),
      }, request);
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh if older than 1 day
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
});

export type Session = typeof auth.$Infer.Session;
export type User = typeof auth.$Infer.Session.user;
