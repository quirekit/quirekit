import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseMarkdown, readCodeBody, renderMarkdown, sameReadingSnapshot } from "./index";

it("retains the same source helpers for selection updates and fenced code", () => {
  const before = parseMarkdown("> ```ts\n> const value = 1;\n> ```");
  const selected = before.update({ selection: { anchor: 4 } }).state;
  expect(sameReadingSnapshot(before, selected)).toBe(true);
  expect(sameReadingSnapshot(before, before.update({ changes: { from: 0, insert: "Title\n" } }).state)).toBe(false);
  const bodies: string[] = [];
  renderMarkdown(selected, "en", undefined, undefined, {
    /** @param context - Canonical state. @param node - Parsed syntax node. @returns No override. */
    renderNode(context, node) {
      if (node.name === "FencedCode") bodies.push(readCodeBody(context.state, node));
      return undefined;
    },
  });
  expect(bodies).toEqual(["const value = 1;"]);
});

it("installs the same prose controls for source, tasks and containers", () => {
  /** @param path - Source adapter relative to this test. @returns Native renderer controls. */
  const controls = (path: string) => {
    const source = readFileSync(new URL(path, import.meta.url), "utf8");
    return new Set([...source.matchAll(/\bh\((Quire\w+|Preview|ReadingBoundary)\b/g)].map(match => match[1]));
  };
  const vue = controls("../../incremark/src/vue/rendering/adapter.ts");
  expect(vue.size).toBeGreaterThan(0);
  expect(controls("./rendering/adapter.ts")).toEqual(vue);
});
