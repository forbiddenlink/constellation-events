import { describe, it, expect, vi, afterEach } from "vitest";
import { getAPOD } from "./nasa";

afterEach(() => vi.unstubAllGlobals());

describe("getAPOD", () => {
  it("passes an abort signal so a slow NASA response cannot hang", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await getAPOD("2026-01-01");
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});
