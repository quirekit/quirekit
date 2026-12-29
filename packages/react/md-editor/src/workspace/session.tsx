import { memo, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { expandedCodeComponents, sameReadingSnapshot } from "@quirekit/incremark-react";
import { focusMdProjection } from "@quirekit/md-editor/controls";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { useMsfeState, type ReactStateSelector } from "@quirekit/msfe-react";
import type { DocumentPropertiesProps } from "@quirekit/msfe-markdown-extras";
import { MdDocumentProperties } from "../properties/panel";
import { useMdControls } from "../controls/context";
import { MdProse } from "../reader";
import type { MdEditorView } from "../types";

// Only this fixed product policy can ignore selection and workspace context.
// Public MdProse hosts may supply stateful HTML restrictions or renderNode.
const reading: ReactStateSelector<MsfeEditor["state"]> = { select: state => state, equal: sameReadingSnapshot };
const DocumentProse = memo(MdProse);

/** @param props - Existing parser. @returns A live reading projection without duplicating the document. */
export function Reader({ editor }: { editor: MsfeEditor }) {
  const { locale } = useMdControls();
  const state = useMsfeState(editor, reading);
  return state && <DocumentProse state={state} locale={locale} components={expandedCodeComponents} />;
}

/** @param props - Properties extension state. @returns A source-backed YAML editor. */
export function Properties({ view }: { view: DocumentPropertiesProps }) {
  return <MdDocumentProperties {...view} />;
}

/**
 * @param editor - The mounted editor, which may change document identity without remounting.
 * @param view - Committed host projection.
 * @param reader - Current reading surface.
 * @param reset - Clear stale targets only when the document scope changes.
 * @returns Mount identity of document-owned reading and panel controls.
 */
export function useDocumentSession(editor: MsfeEditor | undefined, view: MdEditorView, reader: RefObject<HTMLElement | null>, reset: () => void): number {
  const [generation, renew] = useState(0);
  const previous = useRef(view);
  const latest = useRef(reset);
  useLayoutEffect(() => { latest.current = reset; });
  useLayoutEffect(() => editor?.subscribeState({
    select: () => editor.documentScope, change: () => { renew(value => value + 1); latest.current(); },
  }), [editor]);
  useLayoutEffect(() => {
    if (view === previous.current) return;
    previous.current = view;
    if (editor) return focusMdProjection(editor, view === "reading" ? reader.current : null);
  }, [editor, view, reader]);
  return generation;
}
