// @vitest-environment happy-dom
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { expect, it } from "vitest";
import { Board } from "../session";
import { pageOptions } from "./actions";
import type { WhiteboardPageTask } from "./types";

it("keeps page commands usable on direct mounts without the framework presenters", () => {
  const board = new Board({ container: document.body, document: createWhiteboardDocument("standalone") });
  document.body.append(board.root);
  const trigger = pageOptions(board);
  board.root.append(trigger);
  try {
    trigger.click();
    const menu = board.root.querySelector<HTMLElement>('[role="menu"]')!;
    expect(menu.querySelectorAll('[role="menuitem"]')).toHaveLength(6);
    expect(menu.querySelector<HTMLButtonElement>('[aria-label="笔迹回放"]')?.disabled).toBe(false);
    expect(menu.querySelector<HTMLButtonElement>('[aria-label="开始演示"]')?.disabled).toBe(false);
    expect(menu.textContent).not.toMatch(/向[左右]移动/);
    expect(menu.querySelector<HTMLButtonElement>('[aria-label="删除页面"]')!.disabled).toBe(true);
    menu.querySelector<HTMLButtonElement>('[aria-label="重命名"]')!.click();
    expect(menu.isConnected).toBe(false);
    const form = board.root.querySelector("dialog form")!;
    form.querySelector("input")!.value = "上集";
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    expect(board.book.current.title).toBe("上集");
    expect(board.book.past).toHaveLength(1);
    expect(board.root.querySelector("dialog")).toBeNull();
  } finally {
    board.dispose();
  }
});

it("rejects disabled, superseded and stale page commands even when a host retains the callbacks", () => {
  const tasks: (WhiteboardPageTask | undefined)[] = [];
  const board = new Board({
    container: document.body,
    document: createWhiteboardDocument("controlled"),
    onPageTask: task => tasks.push(task)
  });
  document.body.append(board.root);
  const trigger = pageOptions(board);
  board.root.append(trigger);
  try {
    trigger.click();
    const menu = tasks.at(-1);
    if (!menu || !("items" in menu)) throw new Error("Missing page actions");
    menu.select("remove");
    expect(tasks).toHaveLength(1);
    menu.select("rename");
    const rename = tasks.at(-1);
    if (rename?.kind !== "rename") throw new Error("Missing title field");
    menu.close();
    menu.select("duplicate");
    expect(tasks.at(-1)).toBe(rename);
    expect(board.book.past).toHaveLength(0);
    board.transition(() => board.book.change("add"));
    expect(tasks.at(-1)).toBeUndefined();
    rename.submit("过期名称");
    expect(board.book.current.title).toBe("");
    expect(board.book.past).toHaveLength(1);
  } finally {
    board.dispose();
  }
});
