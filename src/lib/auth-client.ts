import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // Unset means same origin, which is right for every host this app is served on.
  baseURL: process.env.NEXT_PUBLIC_APP_URL || undefined,
});

export const { signIn, signOut, signUp, useSession } = authClient;
