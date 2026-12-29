// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QuireDialogContent, QuireDialogRoot, QuireMenu, QuireMenuItem } from "../src";

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

test("a modal stays open when the menu that opened it closes", async () => {
  const dialogUpdates: boolean[] = [];
  const controls: { closeMenu?: () => void; openDialog?: () => void; dialogOpen?: boolean } = {};
  /** @returns A menu and a modal owned by one host. */
  function Host() {
    const [menu, setMenu] = useState(true);
    const [dialog, setDialog] = useState(false);
    controls.closeMenu = () => setMenu(false);
    controls.openDialog = () => setDialog(true);
    controls.dialogOpen = dialog;
    return <>
      <QuireMenu open={menu} onOpenChange={setMenu} portalled={false} trigger={<button type="button">更多操作</button>}>
        <QuireMenuItem value="delete" closeOnSelect={false}>删除</QuireMenuItem>
      </QuireMenu>
      <QuireDialogRoot open={dialog} trapFocus={false} preventScroll={false} restoreFocus={false}
        onOpenChange={next => { dialogUpdates.push(next); setDialog(next); }}>
        <QuireDialogContent title="删除批注"><p>确认删除？</p></QuireDialogContent>
      </QuireDialogRoot>
    </>;
  }
  await act(() => root.render(<Host />));
  await act(async () => { controls.openDialog!(); await new Promise(resolve => setTimeout(resolve, 20)); });
  expect(document.querySelector(".qk-dialog__content")).not.toBeNull();
  await act(async () => { controls.closeMenu!(); await new Promise(resolve => setTimeout(resolve, 20)); });
  expect(dialogUpdates).toEqual([]);
  expect(controls.dialogOpen).toBe(true);
});
