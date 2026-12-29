import { createContext, useLayoutEffect, useState, useMemo, useRef } from "react";
import { createClassicEditorDocumentFontReadiness, createDefaultClassicEditorWebFontOptions } from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";
import type { ClassicEditorProps } from "../types";
import type { FontHost } from "./types";

export const FontContext = createContext<FontHost | undefined>(undefined);

/**
 * @param options - Consumer catalog policy and optional stylesheet metadata.
 * @returns One document-bound font runtime plus mount and update callbacks for the existing editor subscription.
 */
export function useClassicFonts({webFonts,mountedFamilies,fontFamilies,onError}:ClassicEditorProps) {
  const last = useRef<Editor["state"]["doc"]["attrs"] | undefined>(undefined);
  const [editor,mount] = useState<Editor>();
  const [host,assign] = useState<Omit<FontHost,"onError">>();
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    last.current = editor.state.doc.attrs;
    const configured = webFonts ?? createDefaultClassicEditorWebFontOptions();
    const mounted = mountedFamilies ?? fontFamilies?.map(family => ({family}));
    const runtime = createClassicEditorDocumentFontReadiness({
      ownerDocument:editor.view.dom.ownerDocument,
      document:editor.state.doc,
      webFonts:configured && mounted ? {...configured,mountedFamilies:mounted} : configured,
      onStatusChange:() => assign({editor,runtime}),
      onReady:() => {
        if (editor.isDestroyed) return;
        // An installed face can change measurements without a document edit.
        editor.mountedView?.refreshFontMetrics?.({onlyIfFontSetChanged:true});
        assign({editor,runtime});
      }
    });
    assign({editor,runtime});
    return () => runtime.destroy();
  },[editor,webFonts,mountedFamilies,fontFamilies]);
  const value = useMemo(() => host && host.editor === editor ? {...host,onError} : undefined,[editor,host,onError]);
  /** @param current - The document already reported to the host by the normal update event. */
  function update(current:Editor):void {
    const {doc} = current.state;
    // Typing reuses the same theme and font table. Skip even normalizing these
    // resources unless a document command or import has replaced one of them.
    if (value?.editor !== current || (last.current?.fontTheme === doc.attrs.fontTheme && last.current?.fontTable === doc.attrs.fontTable)) return;
    last.current = doc.attrs;
    value.runtime.update(doc);
  }
  return {mount,host:value,update};
}
