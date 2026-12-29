// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { defaultPaintOutline } from "@quirekit/editor-ui/paint-settings";
import { PaintFillSettings } from "./fill";
import { PaintOutlineSettings, PaintShadowSettings } from "./line";
import type { PaintFill } from "./types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const fill: PaintFill = { kind: "gradient", gradient: { type: "rect", angle: 0, scaled: false, rotateWithShape: true, focus: { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 },
  stops: [{ position: 0, color: "#FFFFFF", opacity: 1 }, { position: 0.25, color: "#DC2626", opacity: 0.5 }, { position: 1, color: "#000000", opacity: 1 }] } };
const options = { kinds: ["none", "solid", "gradient"], theme: ["#2563EB"] } as const;
const cleanups: (() => void)[] = [];
afterEach(() => { for (const clean of cleanups.splice(0)) clean(); });

/** @param element - Settings of one part. @returns The line and the opened popover. */
async function open(element: ReactElement) {
  const host = document.createElement("div"), root = createRoot(host);
  document.body.append(host);
  cleanups.push(() => { act(() => root.unmount()); host.remove(); });
  await act(async () => { root.render(element); });
  await act(async () => { host.querySelector("button")!.click(); await new Promise(resolve => setTimeout(resolve, 50)); });
  return { line: host, popover: document.querySelector<HTMLElement>(".qk-editor-setting-popover")! };
}

it("shows the stops of a gradient, and its start in place of the angle", async () => {
  const { line, popover } = await open(createElement(PaintFillSettings, { locale: "en", value: fill, options, onChange() {} }));
  expect(line.textContent).toBe("FillGradient");
  expect(popover.querySelectorAll(".qk-paint__stop")).toHaveLength(3);
  expect(popover.querySelector('[aria-label="Stop 2, 25%"]')).not.toBeNull();
  expect(popover.textContent).toContain("Start");
  expect(popover.textContent).not.toContain("Angle (°)");
});

it("leaves everything unchosen when several values differ", async () => {
  for (const element of [createElement(PaintFillSettings, { locale: "en", value: undefined, options, onChange() {} }),
    createElement(PaintOutlineSettings, { locale: "en", value: undefined, onChange() {} }), createElement(PaintShadowSettings, { locale: "en", value: undefined, onChange() {} })]) {
    const { line, popover } = await open(element);
    expect(line.textContent).toContain("Mixed");
    expect(line.querySelector(".qk-color-picker__trigger-none")).toBeNull();
    expect(popover.querySelector("input:checked")).toBeNull();
    expect(popover.textContent).not.toContain("Transparency");
    for (const clean of cleanups.splice(0)) clean();
  }
});

it("offers width, dash and transparency of an outline", async () => {
  const { line, popover } = await open(createElement(PaintOutlineSettings, { locale: "en", value: defaultPaintOutline, onChange() {} }));
  expect(line.textContent).toBe("Outline0.75 pt");
  for (const label of ["Width (pt)", "Dash", "Transparency"]) expect(popover.textContent).toContain(label);
  expect(popover.textContent).not.toContain("Compound");
});
