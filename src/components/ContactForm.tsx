"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type Status = "idle" | "sending" | "sent" | "error";

export default function ContactForm({ defaultSubject = "" }: { defaultSubject?: string }) {
  const empty = { name: "", email: "", subject: defaultSubject, message: "", website: "" };
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    }).catch(() => null);
    if (response?.ok) {
      setStatus("sent");
      return;
    }
    const body = (await response?.json().catch(() => null)) as { error?: string } | null;
    setError(body?.error ?? "Your message could not be sent. Try again later.");
    setStatus("error");
  }

  if (status === "sent") {
    return (
      <section className="about-section">
        <div>
          <div className="eyebrow">Send a Message</div>
        </div>
        <div>
        <div className="text-aurora text-lg font-semibold">Message sent</div>
        <p className="mt-2 text-sm text-starlight/60">
          Replies go to the email address you entered.
        </p>
        <button
          onClick={() => { setStatus("idle"); setForm(empty); }}
          className="button-ghost mt-4"
        >
          Send another message
        </button>
        </div>
      </section>
    );
  }

  return (
    <section className="about-section">
      <div>
        <div className="eyebrow">Send a Message</div>
      </div>
      <form onSubmit={handleSubmit} className="contact-form grid gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-xs text-starlight/60">
            Name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              className="mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-sm text-starlight focus:outline-none focus:ring-1 focus:ring-aurora"
              placeholder="Your name"
            />
          </label>
          <label className="block text-xs text-starlight/60">
            Email
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
              className="mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-sm text-starlight focus:outline-none focus:ring-1 focus:ring-aurora"
              placeholder="you@example.com"
            />
          </label>
        </div>
        <label className="block text-xs text-starlight/60">
          Subject
          <input
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-sm text-starlight focus:outline-none focus:ring-1 focus:ring-aurora"
            placeholder="What is this about?"
          />
        </label>
        <label className="block text-xs text-starlight/60">
          Message
          <textarea
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            required
            rows={5}
            className="mt-1.5 w-full rounded-xl bg-white/5 border border-white/10 p-2.5 text-sm text-starlight focus:outline-none focus:ring-1 focus:ring-aurora"
            placeholder="Your message..."
          />
        </label>
        <input
          type="text"
          name="website"
          value={form.website}
          onChange={(e) => setForm({ ...form, website: e.target.value })}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        {status === "error" && (
          <p role="alert" className="text-sm text-ember">{error}</p>
        )}
        <div className="flex justify-end">
          <button type="submit" className="button-primary" disabled={status === "sending"}>
            {status === "sending" ? "Sending..." : "Send message"}
          </button>
        </div>
      </form>
    </section>
  );
}
