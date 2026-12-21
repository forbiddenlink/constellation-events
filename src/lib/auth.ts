import { betterAuth } from "better-auth";
import { after } from "next/server";
import { isEmailConfigured, sendEmail, type OutgoingEmail } from "@/lib/email";
import { getDbPool } from "@/lib/db";
import { getProductionOrigins } from "@/lib/site-url";

// Send after the response so the reply time does not reveal whether an
// account exists. Outside a request (tests, scripts) send directly.
function sendInBackground(email: OutgoingEmail): void {
  try {
    after(() => sendEmail(email));
  } catch {
    void sendEmail(email);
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
    sendResetPassword: async ({ user, url }) => {
      sendInBackground({
        to: user.email,
        subject: "Reset your Constellation password",
        text: `Someone asked to reset the password for this account.\n\nSet a new password: ${url}\n\nThe link expires in one hour. If you did not ask for this, ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      sendInBackground({
        to: user.email,
        subject: "Confirm your Constellation email",
        text: `Confirm this address to finish setting up your account: ${url}\n\nIf you did not create an account, ignore this email.`,
      });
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
