import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { documentActions, entries, sheetActions } from "./entries";
import {
  QuireActionMenu, QuireActionSheet, QuireButton, QuireColorEditor, QuireColorPicker, QuireColorPickerRoot, QuireContextMenu, QuireDrawerContent, QuireDrawerRoot, QuireDrawerTrigger, QuireMenu, QuireOverlayProvider, QuireThemeProvider
} from "@quirekit/ui-react";
import { themes } from "./document";
import "@quirekit/ui-react/styles.css";

/** @returns Focusable host, both invocation paths, a guarded close and a nested leaf. */
function Layers() {
  const [events, log] = useState<string[]>([]);
  const editor = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [locked, lock] = useState(true);
  /** @param value - Accepted command returning focus to its editor. */
  function select(value: string) {
    log(previous => [...previous, value]);
    editor.current?.focus();
  }
  return <QuireThemeProvider theme={themes.light}>
    <input ref={editor} aria-label="Editor" /><output>{events.join(",")}</output>
    <QuireMenu trigger={<button>Actions</button>} items={entries} onSelect={select} />
    <div ref={setTarget} data-local-overlay="" />
    {target && <QuireOverlayProvider target={target}>
      <QuireThemeProvider overrides={{ typography: { body: { fontSize: "15px" } } }}>
        <QuireThemeProvider surface={false} overrides={{ components: { Menu: { itemHeight: "44px" } } }}>
          <QuireMenu trigger={<button>Touch menu</button>} items={entries} onSelect={select} />
        </QuireThemeProvider>
      </QuireThemeProvider>
    </QuireOverlayProvider>}
    <QuireContextMenu label="Region" trigger="Context" items={entries} onSelect={select} />
    <QuireActionSheet title="Document actions" trigger={<QuireButton variant="outline">Share</QuireButton>}
      actions={sheetActions} onSelect={value => log(previous => [...previous, value])} />
    <QuireDrawerRoot onCloseRequest={request => { if (locked) request.preventDefault(); }}>
      <QuireDrawerTrigger>Inspect</QuireDrawerTrigger>
      <QuireDrawerContent title="Properties"><button onClick={() => lock(false)}>Unlock</button></QuireDrawerContent>
    </QuireDrawerRoot>
    <QuireActionMenu title="文档命令" actions={documentActions} searchable trigger={<button>Directory</button>}
      onCancel={event => log(previous => [...previous, event.reason])} onAction={event => log(previous => [...previous, event.value])} />
    <QuireColorPicker label="Fill color" defaultValue="#ffad00" showAlpha={false} />
    <QuireColorPickerRoot defaultValue="#ffad00"><QuireColorEditor showBack showAlpha={false} headerActions={<QuireButton variant="text">Apply</QuireButton>} /></QuireColorPickerRoot>
  </QuireThemeProvider>;
}

createRoot(document.getElementById("react")!).render(<StrictMode><Layers /></StrictMode>);
