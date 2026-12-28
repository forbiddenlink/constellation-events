import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import PlannerDate from "./PlannerDate";

it("leaves the date out of the prerendered HTML", () => {
  expect(renderToString(<PlannerDate />)).toBe("<span>Tonight</span>");
});
