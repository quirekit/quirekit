// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { mdCodeLanguages } from "../code/languages";
import { createMdWorkspaceOptions } from "./preset";
import type { MdWorkspaceBindings } from "./types";

/** @returns One host with distinct contributions and no mounted view. */
function bindings(): MdWorkspaceBindings {
  return {
    locale: "en",
    controls: { heading: vi.fn(), task: vi.fn(), code: vi.fn(), image: vi.fn(), disclosure: vi.fn(), highlight: vi.fn(), preview: vi.fn() },
    graphics: { render: vi.fn(), dataView: vi.fn(), flowchart: vi.fn(), mindMap: vi.fn(), whiteboard: vi.fn(), rename: vi.fn() },
    viewport: { id: "viewport" }, shortcut: vi.fn(), slash: { id: "slash" },
    blocks: vi.fn(() => ({ id: "blocks" })), comments: [{ id: "comments" }], pickers: [{ id: "lookup" }], edit: vi.fn(),
  };
}

it("installs one ordered workspace with host extensions after the built-in controls", () => {
  const options = createMdWorkspaceOptions({
    markdown: "", extras: false, containers: false, extensions: [{ id: "host" }],
  }, bindings());
  expect(options.extensions.map(item => "id" in item ? item.id : item.name)).toEqual([
    "starter-kit", "quirekitProse", "dataView", "mindMap", "flowchart", "whiteboard",
    "viewport", "md-shortcuts", "md-search", "slash", "md-placeholder", "host", "blocks", "comments", "lookup",
  ]);
  expect(options).toMatchObject({ markdown: "", mode: "live", readOnly: false });
  expect(options.codeLanguages).toBe(mdCodeLanguages);
});

it("respects explicit empty catalogs, view, block and hint overrides per instance", () => {
  const host = bindings();
  const first = createMdWorkspaceOptions({ view: "source", blockControls: false, readOnly: true, codeLanguages: [], label: "Source" }, host);
  expect(host.blocks).not.toHaveBeenCalled();
  expect(first).toMatchObject({ mode: "source", readOnly: true, codeLanguages: [], label: "Source" });
  expect(first.extensions).not.toContainEqual(expect.objectContaining({ id: "md-placeholder" }));
  const second = createMdWorkspaceOptions({ view: "reading", placeholder: "" }, host);
  expect(second.mode).toBe("live");
  expect(second.extensions).not.toContainEqual(expect.objectContaining({ id: "md-placeholder" }));
  expect(host.blocks).toHaveBeenCalledOnce();
  expect(second.extensions[0]).not.toBe(first.extensions[0]);
});
