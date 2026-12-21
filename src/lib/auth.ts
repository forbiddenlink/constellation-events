import { betterAuth } from "better-auth";
import { after } from "next/server";
import { isEmailConfigured, sendEmail, type OutgoingEmail } from "@/lib/email";
import { getDbPool } from "@/lib/db";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import { getProductionOrigins } from "@/lib/site-url";

// Per recipient and per client, so the reset and verification endpoints
// cannot be used to flood an inbox or burn the sending quota. Shared across
// instances through the database-backed limiter.
const AUTH_EMAIL_LIMITS = {
  recipient: { limit: 3, windowMs: 60 * 60 * 1000 },
  client: { limit: 10, windowMs: 60 * 60 * 1000 },
};

async function sendIfAllowed(email: OutgoingEmail, request?: Request): Promise<void> {
  const checks = [checkSharedRateLimit(`auth-email:to:${email.to.trim().toLowerCase()}`, AUTH_EMAIL_LIMITS.recipient)];
  if (request) checks.push(checkSharedRateLimit(`auth-email:ip:${getClientIp(request)}`, AUTH_EMAIL_LIMITS.client));
  const results = await Promise.all(checks);
  if (results.some((result) => !result.allowed)) {
    console.warn("[auth] account email rate limited");
    return;
  }
  await sendEmail(email);
}

// Send after the response so the reply time does not reveal whether an
// account exists. Outside a request (tests, scripts) send directly.
function sendInBackground(email: OutgoingEmail, request?: Request): void {
  try {
    after(() => sendIfAllowed(email, request));
  } catch {
    void sendIfAllowed(email, request);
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
      sendInBackground({
        to: user.email,
        subject: "Reset your Constellation password",
        text: `Someone asked to reset the password for this account.\n\nSet a new password: ${url}\n\nThe link expires in one hour. If you did not ask for this, ignore this email.`,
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
      sendInBackground({
        to: user.email,
        subject: "Confirm your Constellation email",
        text: `Confirm this address to finish setting up your Constellation account: ${url}\n\nA password was chosen when the account was created. If you did not create it, do not confirm. To take over the address, use "Forgot password?" on the sign-in form instead.`,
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
