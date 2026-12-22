import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SkyAlertsPanel from "./SkyAlertsPanel";

const mockUseSession = vi.fn();
const mockGeo = vi.fn();
vi.mock("@/lib/auth-client", () => ({ useSession: () => mockUseSession() }));
vi.mock("@/hooks/useGeolocation", () => ({ default: () => mockGeo() }));
vi.mock("@/components/AccountAccess", () => ({ default: () => <div>account form</div> }));

const fetchMock = vi.fn();

const json = (data: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));

describe("SkyAlertsPanel", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    // After MSW's beforeAll patches fetch, so this mock is the one called.
    vi.stubGlobal("fetch", fetchMock);
    mockUseSession.mockReturnValue({ data: { user: { id: "u1", email: "ada@example.com" } }, isPending: false });
    mockGeo.mockReturnValue({ status: "ready", lat: 64.843721, lng: -147.723456, error: null });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("asks signed-out visitors to sign in", () => {
    mockUseSession.mockReturnValue({ data: null, isPending: false });
    render(<SkyAlertsPanel />);
    expect(screen.getByText("account form")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads saved choices and saves new ones for the place set above", async () => {
    fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
      init?.method === "PUT"
        ? json({ alerts: { lat: 64.84, lng: -147.72, aurora: true, iss: true } })
        : json({ alerts: { lat: 64.84, lng: -147.72, aurora: true, iss: false } })
    );
    render(<SkyAlertsPanel />);

    const aurora = await screen.findByRole("checkbox", { name: /aurora/i });
    await waitFor(() => expect(aurora).toBeChecked());
    const iss = screen.getByRole("checkbox", { name: /iss/i });
    expect(iss).not.toBeChecked();

    fireEvent.click(iss);
    fireEvent.click(screen.getByRole("button", { name: /save alerts/i }));

    await screen.findByText(/saved/i);
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "PUT")!;
    expect(JSON.parse(init.body)).toEqual({ lat: 64.843721, lng: -147.723456, aurora: true, iss: true });
  });

  it("needs a place before saving", async () => {
    mockGeo.mockReturnValue({ status: "idle", lat: null, lng: null, error: null });
    fetchMock.mockImplementation(() => json({ alerts: null }));
    render(<SkyAlertsPanel />);
    await screen.findByRole("checkbox", { name: /aurora/i });
    expect(screen.getByRole("button", { name: /save alerts/i })).toBeDisabled();
    expect(screen.getByText(/set a place above/i)).toBeInTheDocument();
  });

  it("shows the server's error when saving fails", async () => {
    fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
      init?.method === "PUT" ? json({ error: "Too many changes. Try again shortly." }, 429) : json({ alerts: null })
    );
    render(<SkyAlertsPanel />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /aurora/i }));
    fireEvent.click(screen.getByRole("button", { name: /save alerts/i }));
    expect(await screen.findByText("Too many changes. Try again shortly.")).toBeInTheDocument();
  });

  it("offers no settings when saved choices cannot be loaded, so a save cannot wipe them", async () => {
    fetchMock.mockImplementation(() => json({ error: "Database down" }, 500));
    render(<SkyAlertsPanel />);
    expect(await screen.findByText(/could not load/i)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save alerts/i })).not.toBeInTheDocument();
  });

  it("locks the choices while a save is in flight", async () => {
    let finish: (value: Response) => void = () => {};
    fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
      init?.method === "PUT"
        ? new Promise<Response>((resolve) => {
            finish = resolve;
          })
        : json({ alerts: null })
    );
    render(<SkyAlertsPanel />);
    const aurora = await screen.findByRole("checkbox", { name: /aurora/i });
    fireEvent.click(aurora);
    fireEvent.click(screen.getByRole("button", { name: /save alerts/i }));
    await waitFor(() => expect(aurora).toBeDisabled());
    finish(new Response(JSON.stringify({ alerts: null }), { status: 200 }));
    await screen.findByText(/saved/i);
    expect(aurora).not.toBeDisabled();
  });

  it("drops the previous account's choices when a different account signs in", async () => {
    fetchMock.mockImplementation(() => json({ alerts: { lat: 1, lng: 2, aurora: true, iss: true } }));
    const { rerender } = render(<SkyAlertsPanel />);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /aurora/i })).toBeChecked());

    fetchMock.mockImplementation(() => json({ alerts: null }));
    mockUseSession.mockReturnValue({ data: { user: { id: "u2", email: "bo@example.com" } }, isPending: false });
    rerender(<SkyAlertsPanel />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: /aurora/i })).not.toBeChecked());
    expect(screen.getByRole("checkbox", { name: /iss/i })).not.toBeChecked();
  });
});
