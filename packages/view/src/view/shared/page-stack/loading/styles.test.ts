import { describe, expect, it } from "vitest";
import { PAGE_PLACEHOLDER_STYLES } from "./styles";

/**
 * @param selector - Exact selector text of one rule.
 * @param occurrence - Which rule with that selector to read.
 * @returns Declarations of the rule, with whitespace collapsed.
 */
function readRule(selector: string, occurrence: "first" | "last" = "first"): string {
  const start = occurrence === "first"
    ? PAGE_PLACEHOLDER_STYLES.indexOf(`${selector} {`)
    : PAGE_PLACEHOLDER_STYLES.lastIndexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const open = PAGE_PLACEHOLDER_STYLES.indexOf("{", start);
  return PAGE_PLACEHOLDER_STYLES.slice(open + 1, PAGE_PLACEHOLDER_STYLES.indexOf("}", open)).replace(/\s+/gu, " ");
}

describe("page placeholder styles", () => {
  // A document keeps one paper per page. An indicator on every unpainted paper
  // would animate and own layers for the whole document on every frame.
  it("generates the loading indicator only for papers marked near the viewport", () => {
    expect(readRule(".qk-page-placeholder")).not.toContain("content:");
    expect(PAGE_PLACEHOLDER_STYLES).not.toMatch(/\.qk-page-placeholder::(before|after)\s*\{/u);
    expect(readRule(`.qk-page-placeholder[data-qk-page-near="true"]::before`)).toContain("animation: qk-page-loading");
    expect(readRule(`.qk-page-placeholder[data-qk-page-near="true"]::after`)).toContain("content: 'Loading…'");
  });

  it("stops the indicator of a painted paper instead of only hiding it", () => {
    expect(readRule(`.qk-page-placeholder[data-qk-page-ready="true"]::before`, "last")).toContain("animation: none;");
    expect(readRule(`.qk-page-placeholder[data-qk-page-ready="true"]::after`, "last")).toContain("transform: none;");
  });
});
