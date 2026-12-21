"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

type Status = "idle" | "sending" | "done" | "error";

const INPUT =
  "mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-sm text-starlight focus:outline-none focus:ring-1 focus:ring-aurora";

export default function ResetPasswordForm({ token, error }: { token?: string; error?: string }) {
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState(
    error ? "That reset link has expired or was already used. Request a new one." : "",
  );
  const setting = Boolean(token);

  // Drop the one-time token from the address bar, history and later referrers.
  useEffect(() => {
    if (token && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");
    const result = token
      ? await authClient.resetPassword({ newPassword: value, token })
      : await authClient.requestPasswordReset({ email: value, redirectTo: "/reset-password" });
    if (result.error) {
      setMessage(result.error.message ?? "Something went wrong. Try again.");
      setStatus("error");
      return;
    }
    setStatus("done");
  }

  if (status === "done") {
    return (
      <section className="about-section">
        <div>
          <div className="eyebrow">{setting ? "Password updated" : "Check your email"}</div>
        </div>
        <div>
          <p className="text-sm text-starlight/70">
            {setting
              ? "Sign in with your new password."
              : "If an account uses that address, a reset link is on its way. It expires in one hour."}
          </p>
          <Link href="/marketplace" className="button-ghost mt-4 inline-block">
            Go to the marketplace
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="about-section">
      <div>
        <div className="eyebrow">{setting ? "New password" : "Reset password"}</div>
      </div>
      <form onSubmit={handleSubmit} className="contact-form grid gap-5">
        {setting ? (
          <label className="block text-xs text-starlight/60">
            New password
            <input
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className={INPUT}
            />
          </label>
        ) : (
          <label className="block text-xs text-starlight/60">
            Email
            <input
              type="email"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
              autoComplete="email"
              className={INPUT}
              placeholder="you@example.com"
            />
          </label>
        )}
        {message && (
          <p role="alert" className="text-sm text-ember">{message}</p>
        )}
        <div className="flex justify-end">
          <button type="submit" className="button-primary" disabled={status === "sending"}>
            {status === "sending" ? "Sending..." : setting ? "Set new password" : "Send reset link"}
          </button>
        </div>
      </form>
    </section>
  );
}
