// @vitest-environment happy-dom
import { act } from "react";
import { expect, it, vi } from "vitest";
import { mountBlockTaskCheckbox } from "./task";

it("keeps the list marker width and native input when changing languages", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.body.appendChild(document.createElement("span"));
  element.style.minWidth = "24px";
  let widget: ReturnType<typeof mountBlockTaskCheckbox> | undefined;
  try {
    await act(async () => {
      widget = mountBlockTaskCheckbox(element, { checked: false, readOnly: false, label: "Complete", onCheckedChange: vi.fn() });
    });
    const marker = element.querySelector<HTMLElement>(".qk-prose-task-marker")!;
    const input = element.querySelector("input")!;
    expect(marker.style.inlineSize).toBe("24px");
    expect(input.type).toBe("checkbox");
    await act(async () => widget?.updateLabel("标记为已完成"));
    expect(marker.textContent).toContain("标记为已完成");
    expect(element.querySelector("input")).toBe(input);
  } finally {
    await act(async () => widget?.destroy());
    element.remove();
    vi.unstubAllGlobals();
  }
  expect(element.childElementCount).toBe(0);
});
