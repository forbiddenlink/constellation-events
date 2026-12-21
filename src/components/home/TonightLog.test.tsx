import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import TonightLog from "./TonightLog";
import { tonightHighlights } from "@/lib/mock";

const mockFetch = vi.fn();
global.fetch = mockFetch;

vi.mock("@/hooks/useGeolocation", () => ({
  default: () => ({ status: "idle", lat: null, lng: null })
}));

const json = (data: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status }));
const live = {
  highlights: [{ id: "moon", name: "Waxing Gibbous", type: "Moon Phase", bestTime: "Rising later", magnitude: "80%", metricLabel: "Illum" }],
  source: "astronomy-engine",
  generatedAt: "2026-04-01T00:00:00Z"
};

describe("TonightLog", () => {
  beforeEach(() => mockFetch.mockReset());

  it("shows an unavailable row, not sample targets, and retries", async () => {
    mockFetch.mockReturnValueOnce(json({}, 500)).mockReturnValueOnce(json(live));
    render(<TonightLog />);
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.getByText("Tonight's targets are unavailable.")).toBeInTheDocument();
    expect(screen.queryByText(tonightHighlights[0].name)).not.toBeInTheDocument();
    expect(screen.queryByText("Sample")).not.toBeInTheDocument();
    fireEvent.click(retry);
    expect(await screen.findByText("Waxing Gibbous")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("treats the API's mock fallback as unavailable", async () => {
    mockFetch.mockReturnValueOnce(json({ ...live, highlights: tonightHighlights, source: "mock" }));
    render(<TonightLog />);
    expect(await screen.findByText("Tonight's targets are unavailable.")).toBeInTheDocument();
    expect(screen.queryByText(tonightHighlights[0].name)).not.toBeInTheDocument();
  });

  it("uses plain labels and hides the source token", async () => {
    mockFetch.mockReturnValueOnce(json(live));
    render(<TonightLog />);
    expect(await screen.findByText(/Rises later/)).toBeInTheDocument();
    expect(screen.queryByText(/best Rising later|Source:/)).not.toBeInTheDocument();
  });
  it("says Loading, not Live feed, under the sample rows", async () => {
    mockFetch.mockReturnValueOnce(new Promise(() => {}));
    render(<TonightLog />);
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(screen.queryByText("Live feed")).not.toBeInTheDocument();
    // Let the request reach the mock before the hooks run.
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalled());
  });

  it("shows an honest empty state, not an error, when nothing is up", async () => {
    mockFetch.mockReturnValueOnce(json({ ...live, highlights: [] }));
    render(<TonightLog />);
    expect(await screen.findByText("Nothing bright is up during tonight's dark hours.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    expect(screen.queryByText("Feed unavailable.")).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing else bright tonight.")).not.toBeInTheDocument();
  });

  it("says the sky does not get dark when there is no dark window", async () => {
    mockFetch.mockReturnValueOnce(json({ ...live, highlights: [], darkWindow: false }));
    render(<TonightLog />);
    expect(await screen.findByText("The sky does not get dark tonight.")).toBeInTheDocument();
  });
});
