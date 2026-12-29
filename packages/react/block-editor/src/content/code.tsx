import { memo, useLayoutEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@quirekit/core-react";
import { bindBlockCodeViews, blockCodeHeader, blockCodeTheme, projectBlockCodeTheme, type BlockCodeEntry } from "@quirekit/block-editor/controls";
import { defaultTheme, QuireCodeBlockHeader, QuireOverlayProvider, QuireSelect, QuireThemeProvider,
  QuireToolbar, useQuireKitLocale, useQuireKitTheme } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";

/** @param props - Current live document. @returns Code header portals without moving the editable source. */
export function BlockCodeViews({editor,compact}: {editor: Editor; compact: boolean}) {
  const [entries, setEntries] = useState<readonly BlockCodeEntry[]>([]);
  useLayoutEffect(() => {
    setEntries([]);
    return bindBlockCodeViews(editor, setEntries);
  }, [editor]);
  return entries.map(entry => createPortal(<CodeHeader entry={entry} compact={compact}/>, entry.surface.header, String(entry.key)));
}

/** @param props - A retained NodeView. @returns Document-themed language, display and copy controls. */
const CodeHeader = memo(function CodeHeader({entry,compact}: {entry: BlockCodeEntry; compact: boolean}) {
  const {surface, subscribe} = entry;
  const state = useSyncExternalStore(subscribe, surface.snapshot, surface.snapshot);
  const t = useBlockCopy(), locale = useQuireKitLocale();
  const inherited = useQuireKitTheme() ?? defaultTheme;
  const theme = blockCodeTheme(inherited, state.theme);
  const [error, setError] = useState("");
  const model = useMemo(() => blockCodeHeader(surface, state, locale), [surface, state, locale]);
  useLayoutEffect(() => projectBlockCodeTheme(surface, state.theme === "auto" ? undefined : theme), [surface, state.theme, theme]);
  return <QuireThemeProvider theme={theme} surface={false}>
    <QuireOverlayProvider strategy="fixed">
      <QuireCodeBlockHeader getCode={surface.getCode} title={<>
        <QuireSelect label={t("代码语言")} value={model.language} items={model.languages} disabled={state.readOnly}
          variant="text" size="xs" width="132px" contentWidth="180px"
          onValueChange={value => { if (value !== undefined) setError(model.select(value)); }}/>
        {error && <span role="status" className="qk-type-helper">{t(error)}</span>}
      </>} actions={
        <QuireToolbar label={t("代码显示")} variant="plain" overflow="visible" preserveFocus items={model.controls}
          popupPresentation={compact ? "bottom" : "anchored"} onExecute={event => setError(model.configure(event.value))}/>
      }/>
    </QuireOverlayProvider>
  </QuireThemeProvider>;
});
