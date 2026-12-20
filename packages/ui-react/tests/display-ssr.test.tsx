import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { QuireLocaleProvider } from "../src/providers/context";
import { QuireEmptyState, QuireQRCode, QuireResult, type QuireQRCodeHandle } from "../src/display";
import { qrCodeStatus } from "../src/display/status/qr-capacity";

test("every themed illustration renders its native SVG shapes without a client", () => {
  for (const scene of ["data", "search", "create", "documents", "chart", "table"] as const) {
    const html = renderToStaticMarkup(<QuireEmptyState scene={scene} title="Nothing" illustrated />);
    expect(html).toContain(`data-illustration="${scene}"`);
    expect(html).toContain("<path");
  }
  for (const status of ["info", "success", "warning", "error", "forbidden", "not-found"] as const) {
    const html = renderToStaticMarkup(<QuireResult status={status} title="Result" illustrated />);
    expect(html).toContain(`data-illustration="${status}"`);
    expect(html).toContain("var(--qk-result-accent)");
  }
});

test("the server can render and name QR symbols but cannot export detached markup", async () => {
  let handle: QuireQRCodeHandle | undefined;
  const html = renderToStaticMarkup(<QuireLocaleProvider locale="en">
    <QuireQRCode label="Target" value=" 站点 🚀 " actions={context => { handle = context; return context.status; }} />
  </QuireLocaleProvider>);
  expect(html).toContain('data-state="ready"');
  expect(html).toContain('aria-label="Target"');
  expect(html).toContain('fill="#fff"');
  expect(html).toContain('fill="#000"');
  const points = [...html.matchAll(/M(\d+),(\d+)h1v1h-1z/g)];
  expect(Math.min(...points.map(point => Number(point[1])))).toBe(4);
  expect(Math.min(...points.map(point => Number(point[2])))).toBe(4);
  await expect(handle!.getDataUrl("svg")).rejects.toThrow("mounted");
});

test("capacity preflight respects single-segment data modes, correction, whitespace and UTF-8", () => {
  for (const [segment, limit] of [["9", 5596], ["A", 3391], ["a", 2331], ["😀", 582]] as const) {
    expect(qrCodeStatus(segment.repeat(limit), "M")).toBe("ready");
    expect(qrCodeStatus(segment.repeat(limit + 1), "M")).toBe("error");
  }
  expect(qrCodeStatus(" ", "H")).toBe("ready");
  expect(qrCodeStatus("a".repeat(1274), "H")).toBe("error");
  expect(qrCodeStatus("a".repeat(1274), "L")).toBe("ready");
  for (const value of ["", "\ud800", "a".repeat(2332)]) {
    const html = renderToStaticMarkup(<QuireLocaleProvider locale="en"><QuireQRCode value={value} label="Code" /></QuireLocaleProvider>);
    expect(html).not.toContain("<svg");
    expect(html).toContain(value ? 'data-state="error"' : 'data-state="empty"');
  }
});
