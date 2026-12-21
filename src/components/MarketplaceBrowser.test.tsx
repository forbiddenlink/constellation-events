import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import MarketplaceBrowser from "./MarketplaceBrowser";

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock localStorage
const localStorageData: Record<string, string> = {};
const mockLocalStorage = {
  getItem: vi.fn((key: string) => localStorageData[key] ?? null),
  setItem: vi.fn((key: string, value: string) => { localStorageData[key] = value; }),
  removeItem: vi.fn((key: string) => { delete localStorageData[key]; })
};
Object.defineProperty(window, "localStorage", { value: mockLocalStorage });

// Mock LoadingSpinner
vi.mock("@/components/LoadingSpinner", () => ({
  default: ({ message }: { message: string }) => (
    <div data-testid="loading-spinner">{message}</div>
  )
}));

// Mock ListingCard
vi.mock("@/components/ListingCard", () => ({
  default: ({ listing }: { listing: { id: string; title: string } }) => (
    <div data-testid="listing-card" data-id={listing.id}>
      {listing.title}
    </div>
  )
}));

// Mock the better-auth client. Defaults to signed-out; tests that need the
// seller form opt in with mockUseSession.mockReturnValue(...).
type MockSessionData = { user: { id: string; email: string } } | null;
const mockUseSession = vi.fn<() => { data: MockSessionData }>(() => ({ data: null }));
const authMocks = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({
  useSession: () => mockUseSession(),
  signIn: { email: authMocks.signInEmail },
  signUp: { email: authMocks.signUpEmail },
  signOut: vi.fn()
}));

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

// Timeout for all async tests — component has 150ms debounce
const TIMEOUT = 3000;

describe("MarketplaceBrowser", () => {
  const mockMarketplaceData = {
    listings: [
      {
        id: "1",
        title: "Celestron 8SE",
        tag: "Schmidt-Cassegrain",
        category: "telescope",
        condition: "good",
        priceUsd: 850,
        city: "Tucson, AZ",
        shipping: true,
        description: "Excellent computerized telescope",
        imageUrl: "https://example.com/telescope.jpg",
        status: "approved",
        createdAt: "2026-03-01T10:00:00Z"
      },
      {
        id: "2",
        title: "ZWO ASI294MC Pro",
        tag: "Cooled CMOS",
        category: "camera",
        condition: "like-new",
        priceUsd: 1200,
        city: "Denver, CO",
        shipping: true,
        description: "Professional astrophotography camera",
        imageUrl: "https://example.com/camera.jpg",
        status: "approved",
        createdAt: "2026-03-02T12:00:00Z"
      }
    ],
    count: 2,
    generatedAt: "2026-03-07T20:00:00Z"
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSession.mockReturnValue({ data: null });
    authMocks.signInEmail.mockResolvedValue({ data: {}, error: null });
    authMocks.signUpEmail.mockResolvedValue({ data: { token: "t" }, error: null });
    // Clear localStorage data
    Object.keys(localStorageData).forEach(key => delete localStorageData[key]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading state initially", () => {
    mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(<MarketplaceBrowser />);

    expect(screen.getByTestId("loading-spinner")).toBeInTheDocument();
    expect(screen.getByText("Loading listings...")).toBeInTheDocument();
  });

  it("fetches and displays listings", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText("Celestron 8SE")).toBeInTheDocument();
      expect(screen.getByText("ZWO ASI294MC Pro")).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("displays search input", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      const searchInput = screen.getByPlaceholderText("Search listings...");
      expect(searchInput).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("displays category filter", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText("All categories")).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("shows empty state when no results", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse({ ...mockMarketplaceData, listings: [] }));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText(/No results found/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("shows a sign-in form when signed out, not a token input", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
    }, { timeout: TIMEOUT });

    expect(screen.queryByPlaceholderText("Enter seller token...")).not.toBeInTheDocument();
    expect(screen.queryByText(/Create a new listing/)).not.toBeInTheDocument();
  });

  it("links to password reset from the sign-in form", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    const link = await screen.findByRole("link", { name: /forgot password/i }, { timeout: TIMEOUT });
    expect(link).toHaveAttribute("href", "/reset-password");
  });

  it("asks a new account to confirm its email when sign-up returns no session", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));
    authMocks.signUpEmail.mockResolvedValueOnce({ data: { token: null, user: { id: "u1" } }, error: null });

    render(<MarketplaceBrowser />);
    fireEvent.click(await screen.findByRole("button", { name: "Create account" }, { timeout: TIMEOUT }));
    fireEvent.change(screen.getByPlaceholderText("Name"), { target: { value: "Ada" } });
    fireEvent.change(screen.getByPlaceholderText("Email"), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "correct-horse-9" } });
    fireEvent.submit(screen.getByPlaceholderText("Email").closest("form")!);

    expect(await screen.findByText(/confirm your email/i)).toBeInTheDocument();
  });

  it("explains an unverified email on sign-in", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));
    authMocks.signInEmail.mockResolvedValueOnce({
      data: null,
      error: { status: 403, code: "EMAIL_NOT_VERIFIED", message: "Email not verified" },
    });

    render(<MarketplaceBrowser />);
    fireEvent.change(await screen.findByPlaceholderText("Email", {}, { timeout: TIMEOUT }), { target: { value: "ada@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("Password"), { target: { value: "correct-horse-9" } });
    fireEvent.submit(screen.getByPlaceholderText("Email").closest("form")!);

    expect(await screen.findByText(/sent you a new confirmation link/i)).toBeInTheDocument();
  });

  it("toggles seller form visibility once signed in", async () => {
    mockUseSession.mockReturnValue({ data: { user: { id: "user-1", email: "seller@example.com" } } });
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText(/Create a new listing/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });

    fireEvent.click(screen.getByText(/Create a new listing/));

    await waitFor(() => {
      expect(screen.getByText("New listing")).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("displays seller form fields when expanded and signed in", async () => {
    mockUseSession.mockReturnValue({ data: { user: { id: "user-1", email: "seller@example.com" } } });
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText(/Create a new listing/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });

    fireEvent.click(screen.getByText(/Create a new listing/));

    await waitFor(() => {
      expect(screen.getByText("Title")).toBeInTheDocument();
      expect(screen.getByText(/Price \(USD\)/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("selects first listing by default", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      // The detail panel renders in both mobile and desktop containers
      const headings = screen.getAllByRole("heading", { name: "Celestron 8SE" });
      expect(headings.length).toBeGreaterThanOrEqual(1);
    }, { timeout: TIMEOUT });
  });

  it("displays selected listing details", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      const descriptions = screen.getAllByText("Excellent computerized telescope");
      expect(descriptions.length).toBeGreaterThanOrEqual(1);
    }, { timeout: TIMEOUT });
  });

  it("links the selected listing to the contact form with the listing in the subject", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      const links = screen.getAllByRole("link", { name: "Ask about this listing" });
      expect(links.length).toBeGreaterThanOrEqual(1);
      expect(links[0].getAttribute("href")).toMatch(/^\/contact\?subject=/);
    }, { timeout: TIMEOUT });
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it("handles fetch error gracefully", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));

    render(<MarketplaceBrowser />);

    // Wait for error state to fully render
    await waitFor(() => {
      expect(screen.getByText(/Unable to load marketplace listings/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("handles non-ok response", async () => {
    mockFetch.mockImplementation(() => mockErrorResponse(500));

    render(<MarketplaceBrowser />);

    // Wait for error state to fully render
    await waitFor(() => {
      expect(screen.getByText(/Unable to load marketplace listings/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("displays search & filter heading", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText(/Search/)).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("renders listing header row", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByText("Item")).toBeInTheDocument();
      expect(screen.getByText("Price")).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("renders listing cards", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      const cards = screen.getAllByTestId("listing-card");
      expect(cards.length).toBeGreaterThanOrEqual(1);
    }, { timeout: TIMEOUT });
  });

  it("has search input with correct placeholder", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Search listings...")).toBeInTheDocument();
    }, { timeout: TIMEOUT });
  });

  it("has category select dropdown", async () => {
    mockFetch.mockImplementation(() => mockJsonResponse(mockMarketplaceData));

    render(<MarketplaceBrowser />);

    await waitFor(() => {
      const comboboxes = screen.getAllByRole("combobox");
      expect(comboboxes.length).toBeGreaterThanOrEqual(1);
    }, { timeout: TIMEOUT });
  });
});
