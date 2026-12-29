// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { bindBlockTableMenu } from "@quirekit/block-table";
import { BlockTableMenu } from "./menu";
import type { BlockTableMenuProps } from "./types";

vi.mock("@quirekit/block-table", async load => ({
  ...await load<typeof import("@quirekit/block-table")>(), bindBlockTableMenu: vi.fn()
}));

it("attaches a single table subscription only to the current writable viewport", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const editor = {} as BlockTableMenuProps["editor"];
  const first = document.createElement("div"), second = document.createElement("div");
  const detach = vi.fn(), release = vi.fn();
  const bind = vi.mocked(bindBlockTableMenu).mockReturnValueOnce(detach).mockReturnValueOnce(release);
  try {
    await act(async () => root.render(<BlockTableMenu viewport={first} editor={editor} editable={false} />));
    expect(bind).not.toHaveBeenCalled();
    await act(async () => root.render(<BlockTableMenu viewport={first} editor={editor} />));
    await act(async () => root.render(<BlockTableMenu viewport={first} editor={editor} locale="en" />));
    expect(bind).toHaveBeenCalledExactlyOnceWith(editor, first, expect.any(Function));
    await act(async () => root.render(<BlockTableMenu viewport={second} editor={editor} />));
    expect(detach).toHaveBeenCalledTimes(1);
    expect(bind).toHaveBeenLastCalledWith(editor, second, expect.any(Function));
    await act(async () => root.render(<BlockTableMenu viewport={second} editor={editor} editable={false} />));
    expect(release).toHaveBeenCalledTimes(1);
    expect(host.childElementCount).toBe(0);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
