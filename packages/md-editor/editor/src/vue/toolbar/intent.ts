import { vueMdGraphics } from "../extensions";
import { openMdGraphic } from "../../workspace/graphics";
import { type MsfeEditor, type MsfeTarget } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../types";
import type { MdChromeIntents } from "../mobile/types";
import { dispatchMdIntent } from "../../workspace/intent";
/** @param editor - Canonical command owner. @param value - Installed chrome action. @param locale - Content language. @param target - Fresh original intent. @param intents - Product workspaces, shared by every entry. */
export function dispatchChromeIntent(editor: MsfeEditor, value: string, locale: MdEditorLocale, target: MsfeTarget | undefined, intents: MdChromeIntents): void {
  dispatchMdIntent(editor, value, locale, target, intents, () => openMdGraphic(editor, value, target, vueMdGraphics));
}
