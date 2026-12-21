import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/components/PlannerDate", () => ({ default: () => null }));
vi.mock("@/components/PlannerLocationSearch", () => ({ default: () => null }));
vi.mock("@/components/TonightPlannerPanel", () => ({ default: () => <div className="plan-verdict" /> }));

import PlannerPage from "./page";

describe("PlannerPage", () => {
  // .plan-verdict is rendered by TonightPlannerPanel only once a plan has loaded.
  it("hides the sample itinerary once a plan has loaded", () => {
    render(<PlannerPage />);

    const sample = screen.getByRole("region", { name: /Example itinerary/ });

    expect(sample).toHaveClass("[.plan-root:has(.plan-verdict)_&]:hidden");
  });
});
