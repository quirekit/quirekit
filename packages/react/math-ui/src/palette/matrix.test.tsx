import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { resolveMathUiText } from "@quirekit/math-ui/controls";
import { Matrix } from "./matrix";

it("locks the two-column cases layout while keeping both dimensions editable for ordinary matrices", () => {
  const insert = vi.fn();
  for (const locale of ["en", "zh-CN"] as const) {
    const text = resolveMathUiText(locale);
    for (const environment of ["cases", "bmatrix"] as const) {
      const html = renderToStaticMarkup(<Matrix environment={environment} text={text} back={vi.fn()} insert={insert} />);
      const controls = html.match(/<button[^>]*role="combobox"[^>]*>/g) ?? [];
      expect(controls).toHaveLength(2);
      expect(controls[0]).not.toContain("disabled");
      expect(controls[1]?.includes("disabled")).toBe(environment === "cases");
      expect(html).toContain(text.messages.matrixInsert);
    }
  }
  expect(insert).not.toHaveBeenCalled();
});
