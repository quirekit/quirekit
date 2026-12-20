import { expect, it, vi } from "vitest";
import { documentTitle, noticeBackground, observeNoticeVisibility, projectFileShortcuts, projectZoomMenu, stepZoomPreset } from "./index";
import { projectFontSizeField } from "../formatting/font-size-field";

it("keeps file modifier labels and ordering consistent for the owner's platform", () => {
  expect(projectFileShortcuts("MacIntel")).toEqual({
    open: ["⌘", "O"], save: ["⌘", "S"], saveAs: ["⇧", "⌘", "S"], print: ["⌘", "P"],
  });
  expect(projectFileShortcuts("Win32")).toEqual({
    open: ["Ctrl", "O"], save: ["Ctrl", "S"], saveAs: ["Ctrl", "Shift", "S"], print: ["Ctrl", "P"],
  });
});

it("hides only the owning product's final extension", () => {
  expect(documentTitle("Report.v2.XLSX", ".xlsx")).toBe("Report.v2");
  expect(documentTitle("Report.xlsx.bak", ".xlsx")).toBe("Report.xlsx.bak");
  expect(documentTitle("Report.pdf")).toBe("Report.pdf");
});

it("keeps a localized notice label inside the SVG text node", () => {
  const tile = decodeURIComponent(noticeBackground("A & B <test>"));
  expect(tile).toContain(">A &amp; B &lt;test&gt;</text>");
});

it("publishes only the latest notice check and discards results after disposal", async () => {
  const pending: ((value: boolean) => void)[] = [];
  const dispose = vi.fn(), publish = vi.fn();
  let change!: () => void;
  const stop = observeNoticeVisibility({
    read: () => new Promise(resolve => pending.push(resolve)),
    subscribe: listener => { change = listener; return dispose; }
  }, publish);
  change();
  pending[1]!(true);
  await Promise.resolve();
  pending[0]!(false);
  await Promise.resolve();
  change();
  stop();
  stop();
  pending[2]!(false);
  await Promise.resolve();
  expect(publish.mock.calls).toEqual([[true]]);
  expect(dispose).toHaveBeenCalledOnce();
});

it("keeps the effective percentage on the active fit mode and preserves custom ordering", () => {
  const modes = [{ value: "fit-width", label: "Fit width" }];
  const model = { modes, value: "fit-width", percent: 83 };
  expect(projectZoomMenu(model)[0]?.label).toBe("Fit width · 83%");
  expect(projectZoomMenu({ ...model, compact: true })[0]?.label).toBe("83%");
  expect(projectZoomMenu({ ...model, value: "83" })[1]?.value).toBe("83");
  const classic = projectZoomMenu({ ...model, includeEffective: true });
  expect(classic.map(item => item.value)).toContain("83");
  expect(classic.findIndex(item => item.value === "83")).toBeGreaterThan(classic.findIndex(item => item.value === "75"));
  expect(stepZoomPreset(83, 1)).toBe(100);
  expect(stepZoomPreset(83, -1, [25, 67, 100])).toBe(67);
  expect(stepZoomPreset(400, 1)).toBeUndefined();
});

it("shares the locale-specific option list across selections and preserves mixed state", () => {
  const zh = projectFontSizeField("zh-CN", 12);
  expect(zh.value).toBe("zh:12");
  expect(zh.options.some(item => item.label === "小四" && item.value === zh.value)).toBe(true);
  expect(projectFontSizeField("en", 12).value).toBe("12");
  expect(projectFontSizeField("zh-CN", null)).toMatchObject({ value: null });
  expect(projectFontSizeField("zh-CN", 10.5).options).toBe(zh.options);
});
