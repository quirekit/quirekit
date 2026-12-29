// @vitest-environment happy-dom
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { expect, it, vi } from "vitest";
import { Board } from "../../session";
import { bindClipboard } from "../clipboard";
import { bindContext } from "./binding";

it("opens a keyboard-operable menu for a direct workspace without a host presenter", () => {
  const board = new Board({ container: document.body, document: createWhiteboardDocument("standalone") });
  document.body.append(board.root);
  const gallery = vi.fn();
  try {
    bindContext(board, bindClipboard(board), gallery);
    board.canvas.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }));
    const menu = board.root.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu).toBeTruthy();
    expect(menu.getAttribute("aria-label")).toBe("画布操作");
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(document.activeElement?.getAttribute("role")).toBe("menuitem");
    menu.querySelector<HTMLButtonElement>('[aria-label="素材库"]')!.click();
    expect(gallery).toHaveBeenCalledOnce();
    expect(menu.isConnected).toBe(false);
    expect(board.book.past).toHaveLength(0);
    board.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ContextMenu", bubbles: true }));
    expect(board.root.querySelector('[role="menu"]')).not.toBeNull();
  } finally {
    board.dispose();
  }
  expect(board.dismissContext).toBeUndefined();
});
