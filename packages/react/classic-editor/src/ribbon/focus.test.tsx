// @vitest-environment happy-dom
import { useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import type { Editor } from "@quirekit/core-react";
import { QuireToolbar, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { afterEach, expect, it, vi } from "vitest";
import { createRibbonFocus } from "./focus";

let app: Root | undefined;
afterEach(() => { app?.unmount(); document.body.replaceChildren(); });

const items: readonly QuireKitToolbarEntry[] = [
  {value:"margins",label:"页边距",text:"页边距",kind:"disclosure"}, {value:"mark",label:"标记",text:"标记"}
];

/** @returns The ribbon's toolbar over a document surface; choosing the preset changes the document, as page setup does. */
function mountRibbon() {
  const input = document.body.appendChild(document.createElement("textarea"));
  const pm = {doc:{},selection:{eq:() => true},storedMarks:null};
  const view = {focus:() => input.focus(),hasFocus:() => document.activeElement === input};
  const editor = {isDestroyed:false,state:{pm},view,mountedView:view} as unknown as Editor;

  /** @returns A header that owns its toolbar's focus. */
  function Ribbon() {
    const [root,setRoot] = useState<HTMLElement | null>(null);
    const focus = useMemo(() => createRibbonFocus(editor,root),[root]);
    return <header ref={setRoot}>
      <QuireToolbar label="页面" items={items} onExecute={() => { void Promise.resolve().then(focus.executed); }} onOpenChange={focus.openChange}
        renderContent={scope => <button data-preset="" onClick={() => { pm.doc = {}; scope.setExpanded(false); }}>窄</button>}/>
    </header>;
  }
  app = createRoot(document.body.appendChild(document.createElement("div")));
  flushSync(() => app!.render(<Ribbon/>));
  const find = (selector:string) => document.querySelector<HTMLElement>(selector)!;
  return {input,find,trigger:find('[aria-label="页边距"]')};
}

/** Opens the popup and waits until it holds the keyboard. */
async function open({trigger,find}: ReturnType<typeof mountRibbon>): Promise<void> {
  trigger.focus();
  trigger.click();
  await vi.waitFor(() => expect(find("[role=dialog]").contains(document.activeElement)).toBe(true));
}

it("returns to the document after a popup changed it, though the popup gives focus back to its trigger", async () => {
  const ribbon = mountRibbon(), restored = vi.fn();
  await open(ribbon);
  ribbon.trigger.addEventListener("focus",restored);
  ribbon.find("[data-preset]").click();
  await vi.waitFor(() => expect(restored).toHaveBeenCalled());
  await vi.waitFor(() => expect(document.activeElement).toBe(ribbon.input));
});

it("keeps the keyboard on the trigger after a popup is dismissed, as the Vue ribbon does", async () => {
  const ribbon = mountRibbon();
  await open(ribbon);
  document.activeElement!.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
  await vi.waitFor(() => expect(document.activeElement).toBe(ribbon.trigger));
  await new Promise(resolve => setTimeout(resolve,50));
  expect(document.activeElement).toBe(ribbon.trigger);
});

it("returns to the document after a command run from the keyboard", async () => {
  const ribbon = mountRibbon(), mark = ribbon.find('[aria-label="标记"]');
  mark.focus();
  mark.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(ribbon.input));
});
