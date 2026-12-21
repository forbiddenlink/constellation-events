import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import EventsFeedWithFilters from "./EventsFeedWithFilters";

const mockFetch = vi.fn();
global.fetch = mockFetch;

vi.mock("@/hooks/useGeolocation", () => ({
  default: () => ({ status: "idle", lat: null, lng: null }),
  requestGeolocation: vi.fn()
}));

const json = (data: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status }));
const empty = { events: [], location: null, generatedAt: "2026-04-01T00:00:00Z" };

describe("EventsFeedWithFilters", () => {
  beforeEach(() => mockFetch.mockReset());

  it("says loading, not empty, before the first fetch starts", () => {
    const html = renderToString(<EventsFeedWithFilters />);
    expect(html).toContain("Loading upcoming events...");
    expect(html).not.toContain("No upcoming events found");
  });

  it.each([500, 403])("offers Retry after HTTP %i and refetches", async (status) => {
    mockFetch.mockReturnValueOnce(json({}, status)).mockReturnValueOnce(json(empty));
    render(<EventsFeedWithFilters />);
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByText(/Scores reflect moonlight/)).not.toBeInTheDocument();
    fireEvent.click(retry);
    expect(await screen.findByText("No upcoming events found")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
  it("offers no Conjunctions tab, since no event has that type", () => {
    mockFetch.mockReturnValueOnce(json(empty));
    render(<EventsFeedWithFilters />);
    expect(screen.queryByRole("button", { name: "Conjunctions" })).not.toBeInTheDocument();
  });

});
