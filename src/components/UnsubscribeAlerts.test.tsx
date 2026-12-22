import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UnsubscribeAlerts from "./UnsubscribeAlerts";

const fetchMock = vi.fn();

describe("UnsubscribeAlerts", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("does nothing until the button is pressed, so link scanners cannot unsubscribe", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    render(<UnsubscribeAlerts token="tok_123" />);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /stop sky alerts/i }));
    expect(await screen.findByText(/alerts are off/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/alerts/unsubscribe?token=tok_123", { method: "POST" });
  });

  it("explains an expired or unknown link", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 404 }));
    render(<UnsubscribeAlerts token="old" />);
    fireEvent.click(screen.getByRole("button", { name: /stop sky alerts/i }));
    expect(await screen.findByText(/link is not valid/i)).toBeInTheDocument();
  });

  it("shows no button without a token", () => {
    render(<UnsubscribeAlerts />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/link is not valid/i)).toBeInTheDocument();
  });
});
