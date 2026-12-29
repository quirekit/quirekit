// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test, vi } from "vitest";
import { QuireColorPickerRoot } from "../src/color/picker";
import { QuireColorPalette } from "../src/color/palette";

test("draws the selection ring of a white swatch in the strong border color", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  onTestFinished(async () => {
    await act(() => root.unmount());
    host.remove();
  });
  await act(() => root.render(<QuireColorPickerRoot inline value="#FFFFFF">
    <QuireColorPalette colors={[["#FFFFFF", "#112233"]]} swatchesOnly swatchLabel={color => color} />
  </QuireColorPickerRoot>));
  const white = host.querySelector<HTMLButtonElement>('[aria-label="#FFFFFF"]')!;
  expect(white.dataset.state).toBe("checked");
  expect(white.style.color).toBe("var(--qk-color-border-strong)");
  expect(host.querySelector<HTMLButtonElement>('[aria-label="#112233"]')!.style.color).not.toBe("var(--qk-color-border-strong)");
});
