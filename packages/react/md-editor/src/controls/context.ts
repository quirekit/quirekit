import type { MdImageStorage, MdDocumentLinkSource } from "@quirekit/md-editor";
import { createContext, useContext, type RefObject } from "react";
import { mdEditorMessages, type MdEditorLocale } from "@quirekit/md-editor/controls";
import type { MsfeEditor } from "@quirekit/msfe-core";

export const DocumentContext = createContext<{ editor?: MsfeEditor | undefined; locale: MdEditorLocale; mobile: boolean; overlay?: RefObject<HTMLDivElement | null>; root?: RefObject<HTMLDivElement | null>; mobileTask?: RefObject<HTMLElement | null>; fixed?: boolean; documents?: MdDocumentLinkSource | undefined; images?: MdImageStorage | undefined }>({ locale: "zh-CN", mobile: false });

/** @returns The current document's language, layout and source owner, shared by every portal. */
export function useMdControls() {
  const context = useContext(DocumentContext);
  return { ...context, text: mdEditorMessages[context.locale] };
}
