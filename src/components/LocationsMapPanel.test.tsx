import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock useGeolocation hook
vi.mock("@/hooks/useGeolocation", () => ({
  default: vi.fn()
}));

// Mock next/dynamic to render StarMap synchronously
vi.mock("next/dynamic", () => ({
  default: () => {
    // Return a mock component
    return function MockStarMap({ showLightPollution, overlayOpacity }: { showLightPollution: boolean; overlayOpacity: number }) {
      return (
        <div data-testid="star-map" data-light-pollution={String(showLightPollution)} data-opacity={overlayOpacity}>
          Mock Star Map
        </div>
      );
    };
  }
}));

import useGeolocation from "@/hooks/useGeolocation";
import LocationsMapPanel from "./LocationsMapPanel";

const mockUseGeolocation = vi.mocked(useGeolocation);

function mockJsonResponse(data: unknown) {
  return Promise.resolve(new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  }));
}

function mockErrorResponse(status = 500) {
  return Promise.resolve(new Response(JSON.stringify({ error: "Error" }), {
    status,
    headers: { "Content-Type": "application/json" }
  }));
}

describe("LocationsMapPanel", () => {
  const mockLocationStats = {
    userDarkSkyScore: 68,
    conditions: {
      moonIllumination: 45,
      cloudCover: 20,
      weatherQuality: 78,
      weatherSource: "openweather"
    }
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseGeolocation.mockReturnValue({
      status: "idle",
      lat: null,
      lng: null,
      error: null
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the panel title", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText("Sky quality map")).toBeInTheDocument();
  });

  it("renders the panel description", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText(/Light pollution map with local cloud and moon readings/)).toBeInTheDocument();
  });

  it("renders the StarMap component", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByTestId("star-map")).toBeInTheDocument();
  });

  it("renders layer toggle buttons", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText("Light pollution")).toBeInTheDocument();
    // Clouds and Moon are stats labels, not separate toggle buttons in this component
  });

  it("toggles light pollution layer when clicked", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    const toggleButton = screen.getByText("Light pollution");

    // Initially active (border-aurora)
    expect(toggleButton.className).toContain("border-aurora");
    expect(toggleButton.className).toContain("text-aurora");

    fireEvent.click(toggleButton);

    // After click, should be inactive
    expect(toggleButton.className).toContain("border-white/20");
    expect(toggleButton.className).toContain("text-starlight/60");
  });

  it("renders light pollution intensity slider", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText("Overlay opacity")).toBeInTheDocument();
    expect(screen.getByRole("slider")).toBeInTheDocument();
  });

  it("updates opacity when slider changes", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "50" } });

    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("passes light pollution state to StarMap", async () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      const starMap = screen.getByTestId("star-map");
      expect(starMap).toHaveAttribute("data-light-pollution", "true");
    });
  });

  it("passes opacity to StarMap", async () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      const starMap = screen.getByTestId("star-map");
      expect(starMap).toHaveAttribute("data-opacity", "0.7");
    });
  });

  it("fetches and displays location stats", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(screen.getByText("20%")).toBeInTheDocument(); // Cloud cover
    });
  });

  it("displays Bortle class estimate", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(screen.getByText(/Bortle \(1–9\)/)).toBeInTheDocument();
      // Bortle = 9 - (68 / 12) = 9 - 5.67 = 3.33 -> 3
      expect(screen.getByText("3")).toBeInTheDocument();
    });
  });

  it("displays moon illumination", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      // Find the stat box for Moon with value 45%
      expect(screen.getByText("45%")).toBeInTheDocument();
    });
  });

  it("displays weather quality score", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(screen.getByText(/Weather quality score 78/)).toBeInTheDocument();
    });
  });

  it("displays weather source", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(screen.getByText(/via openweather/)).toBeInTheDocument();
    });
  });

  it("shows n/a values when stats are unavailable", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    // Stats boxes should show n/a before data loads
    const naValues = screen.getAllByText("n/a");
    expect(naValues.length).toBeGreaterThanOrEqual(3);
  });

  it("includes geolocation params when available", async () => {
    mockUseGeolocation.mockReturnValue({
      status: "ready",
      lat: 36.1147,
      lng: -115.1728,
      error: null
    });

    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
      const call = mockFetch.mock.calls[0][0];
      const url = typeof call === "string" ? call : (call as Request).url;
      expect(url).toContain("lat=36.1147");
    });
  });

  it("adds limit=1 to fetch query", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockLocationStats));

    render(<LocationsMapPanel />);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
      const call = mockFetch.mock.calls[0][0];
      const url = typeof call === "string" ? call : (call as Request).url;
      expect(url).toContain("limit=1");
    });
  });

  it("applies glass styling to container", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    const { container } = render(<LocationsMapPanel />);

    const glassContainer = container.querySelector(".glass.rounded-3xl.p-6");
    expect(glassContainer).toBeInTheDocument();
  });

  it("says where the night-lights layer comes from and how old it is", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText(/NASA's 2016 satellite composite/)).toBeInTheDocument();
  });

  it("has no placeholder layer buttons or chip", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.queryByRole("button", { name: "Clouds" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Moon" })).not.toBeInTheDocument();
    expect(screen.queryByText("Bortle map overlay")).not.toBeInTheDocument();
  });

  it("says Not rated here when the score is unknown", async () => {
    mockFetch.mockImplementation(async () => new Response(JSON.stringify({ userDarkSkyScore: null })));

    render(<LocationsMapPanel />);

    expect(await screen.findByText("Not rated here")).toBeInTheDocument();
  });

  it("renders darker is better hint", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    expect(screen.getByText("Darker is better")).toBeInTheDocument();
  });

  it("handles fetch error gracefully", async () => {
    mockFetch.mockImplementation(() => mockErrorResponse(500));

    const { container } = render(<LocationsMapPanel />);

    // Should still render the component without crashing
    await waitFor(() => {
      expect(container.firstChild).toBeInTheDocument();
    });
  });

  it("handles non-ok response gracefully", async () => {
    mockFetch.mockImplementation(() => mockErrorResponse(500));

    const { container } = render(<LocationsMapPanel />);

    // Should still render without crashing
    await waitFor(() => {
      expect(container.firstChild).toBeInTheDocument();
    });
  });

  it("slider has correct min and max values", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    const slider = screen.getByRole("slider");
    expect(slider).toHaveAttribute("min", "20");
    expect(slider).toHaveAttribute("max", "90");
  });

  it("slider has accessible label", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<LocationsMapPanel />);

    const slider = screen.getByRole("slider");
    expect(slider).toHaveAttribute("aria-label", "Overlay opacity");
  });

  it("has minimum height on container", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));

    const { container } = render(<LocationsMapPanel />);

    const panel = container.querySelector(".min-h-\\[420px\\]");
    expect(panel).toBeInTheDocument();
  });
});
