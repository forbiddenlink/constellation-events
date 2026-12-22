import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "@/lib/email";

describe("sendEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("passes custom headers to Resend, for one-click unsubscribe", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail({
      to: "ada@example.com",
      subject: "s",
      text: "t",
      headers: { "List-Unsubscribe": "<https://site.example/u>" },
    });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.headers).toEqual({ "List-Unsubscribe": "<https://site.example/u>" });
  });

  it("sends no headers field when none are given", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail({ to: "ada@example.com", subject: "s", text: "t" });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty("headers");
  });
});
