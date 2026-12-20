import { expect, it } from "vitest";
import { layoutStaticCss } from "./layout";

it("reserves the widest text invisibly and gives digits one width", () => {
  expect(layoutStaticCss).toMatch(/\.qk-steady-value \{[^}]*font-variant-numeric: tabular-nums/);
  expect(layoutStaticCss).toMatch(/\.qk-steady-value::after \{ content: attr\(data-widest\);[^}]*height: 0;[^}]*visibility: hidden/);
});
