"use client";

import Link from "next/link";
import { useState } from "react";

type State = "ready" | "working" | "done" | "invalid" | "error";

export default function UnsubscribeAlerts({ token }: { token?: string }) {
  const [state, setState] = useState<State>(token ? "ready" : "invalid");

  async function unsubscribe() {
    if (!token) return;
    setState("working");
    try {
      const response = await fetch(`/api/alerts/unsubscribe?token=${encodeURIComponent(token)}`, {
        method: "POST",
      });
      setState(response.ok ? "done" : response.status === 404 || response.status === 400 ? "invalid" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <p role="status">
        Sky alerts are off. You can turn them back on from the <Link className="link-ink" href="/planner">planner</Link>.
      </p>
    );
  }
  if (state === "invalid") {
    return (
      <p>
        This link is not valid. Manage alerts from the <Link className="link-ink" href="/planner">planner</Link> while signed in.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <button type="button" className="link-ink disabled:opacity-50" onClick={unsubscribe} disabled={state === "working"}>
        {state === "working" ? "Turning off..." : "Stop sky alerts"}
      </button>
      {state === "error" ? <p role="alert">Something went wrong. Try again.</p> : null}
    </div>
  );
}
