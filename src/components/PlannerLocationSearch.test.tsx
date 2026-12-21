import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";

const getCurrentPosition = vi.fn();

// The geolocation store is a module singleton, so load it fresh per test.
async function renderSearch() {
  vi.resetModules();
  const { default: PlannerLocationSearch } = await import("./PlannerLocationSearch");
  render(<PlannerLocationSearch />);
}

const deny = () =>
  getCurrentPosition.mockImplementation((_ok, fail) => fail({ message: "User denied Geolocation" }));
const useMyLocation = () => fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
const change = () => fireEvent.click(screen.getByRole("button", { name: "Change" }));

describe("PlannerLocationSearch", () => {
  beforeEach(() => {
    window.localStorage.clear();
    getCurrentPosition.mockReset();
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
  });

  afterEach(cleanup);

  it("shows the city search after Change", async () => {
    window.localStorage.setItem("constellation.location", JSON.stringify({ lat: 51.5, lng: -0.12 }));
    await renderSearch();

    change();

    expect(screen.getByRole("textbox", { name: "Search for a city" })).toBeInTheDocument();
  });

  it("closes the search once Use my location succeeds", async () => {
    window.localStorage.setItem("constellation.location", JSON.stringify({ lat: 51.5, lng: -0.12 }));
    getCurrentPosition.mockImplementation((ok) => ok({ coords: { latitude: 40, longitude: -100 } }));
    await renderSearch();

    change();
    await act(async () => useMyLocation());

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("40.00, -100.00")).toBeInTheDocument();
  });

  it("shows the denial reason, keeps search, and asks again on a second click", async () => {
    deny();
    await renderSearch();

    await act(async () => useMyLocation());

    expect(screen.getByRole("alert")).toHaveTextContent("User denied Geolocation");
    expect(screen.getByRole("textbox", { name: "Search for a city" })).toBeInTheDocument();

    await act(async () => useMyLocation());
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it("keeps the saved location when a new request is denied", async () => {
    window.localStorage.setItem("constellation.location", JSON.stringify({ lat: 51.5, lng: -0.12 }));
    deny();
    await renderSearch();

    change();
    await act(async () => useMyLocation());

    expect(screen.getByRole("alert")).toHaveTextContent("User denied Geolocation");
    expect(screen.getByRole("textbox", { name: "Search for a city" })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem("constellation.location")!)).toEqual({ lat: 51.5, lng: -0.12 });
    const { default: useGeolocation } = await import("@/hooks/useGeolocation");
    let state: ReturnType<typeof useGeolocation> | undefined;
    render(<Probe />);
    function Probe() {
      state = useGeolocation();
      return null;
    }
    expect(state).toMatchObject({ status: "ready", lat: 51.5, lng: -0.12 });
  });
});
