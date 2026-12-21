import { betterAuth } from "better-auth";
import { getDbPool } from "@/lib/db";
import { getProductionOrigins } from "@/lib/site-url";

export const auth = betterAuth({
  database: getDbPool(),
  // baseURL (BETTER_AUTH_URL) is one host; the site is also served on the
  // production domain and per-deployment hosts, so sign-in must accept those.
  trustedOrigins: getProductionOrigins(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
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
