import { useId, useState } from "react";
import { blockScriptFontOptions, blockScriptLabels, localizeBlockEntries, setBlockFonts } from "@quirekit/block-editor/controls";
import { EditorToolDialog, EditorUIFontInput } from "@quirekit/editor-ui-react";
import { QuireButton, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockDialogProps, BlockControlProps } from "./types";

/** @param props - Captured font selection. @returns One atomic script-font editor. */
export function BlockFonts({editor, close, state}: BlockDialogProps & Pick<BlockControlProps, "state">) {
  const t = useBlockCopy();
  const formId = useId();
  const locale = useQuireKitLocale();
  const [source] = useState(editor.state.pm);
  const [draft, setDraft] = useState(state.fonts);
  /** Only the selection captured at open accepts these script families. */
  function apply() {
    if (editor.isEditable) { setBlockFonts(editor,source,draft); close(); }
  }
  return <EditorToolDialog locale={locale} title={t("字体配置")} size="mini" height="auto" show restoreFocus={false} onClose={close} footer={<>
    <QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
    <QuireButton disabled={!editor.isEditable} type="submit" form={formId}>{t("应用")}</QuireButton>
  </>}>
    <form id={formId} className="qk-layout-panel" onSubmit={event => {event.preventDefault();apply();}}>
      {(Object.keys(blockScriptLabels) as Array<keyof typeof blockScriptLabels>).map(slot =>
        <EditorUIFontInput key={slot} label={t(blockScriptLabels[slot])} value={draft[slot] ?? ""} placeholder={t("继承默认字体")}
          options={localizeBlockEntries(locale,blockScriptFontOptions)} disabled={!editor.isEditable} allowCustomValue onSelect={value => setDraft({...draft,[slot]:value ?? ""})}/>)}
    </form>
  </EditorToolDialog>;
}
