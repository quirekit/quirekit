import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { blockFontChoices, blockFontSizeField, blockTypeChoices, localizeBlockEntries, blockPickerColor, commitBlockField, createBlockPalette, initialBlockPalette,
  type BlockFontTarget } from "@quirekit/block-editor/controls";
import { EditorUIColorSplitButton, EditorUIFontField, EditorUIFontSizeField } from "@quirekit/editor-ui-react";
import { QuireSelect, QuireToolbarField, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockControlProps } from "./types";

/** @param props - Current font script, selection and disclosure. @returns Shared fields for the product catalog. */
export function BlockField({scope, state, target, editor}: BlockControlProps & {target: BlockFontTarget}) {
  const t = useBlockCopy();
  const locale = useQuireKitLocale();
  const {value, label} = scope.item;
  const source = useRef(editor.state.pm);
  useLayoutEffect(() => { if (scope.expanded) source.current = editor.state.pm; },[editor,scope.expanded]);
  /** @param next - Public field selection; preserve the range captured at disclosure. */
  function change(next?: string | number | null) {
    if (!scope.disabled && commitBlockField(editor,source.current,value,target,next,scope.execute)) scope.setExpanded(false);
  }
  if (value === "block") return <QuireToolbarField label={label} disabled={scope.disabled} expanded={scope.expanded} width="126px">
    {({size}) => <QuireSelect label={label} size={size} width="126px" contentWidth="180px" value={state.block}
      items={localizeBlockEntries(locale,blockTypeChoices)} placeholder={t("混合格式")} disabled={scope.disabled}
      open={scope.expanded} onOpenChange={scope.setExpanded} onValueChange={change}/>}
  </QuireToolbarField>;
  if (value === "font") {
    const family = target === "all" ? state.font : state.fonts[target];
    return <EditorUIFontField kind="family" scope={scope} label={label} allowCustomValue formatState={family === null ? "mixed" : "single"}
      placeholder={family === null ? t("混合字体") : family || t("默认字体")} value={family === null ? "" : "font:" + (family || "default")}
      options={localizeBlockEntries(locale,blockFontChoices)} onSelect={change}/>;
  }
  if (value === "size") return <EditorUIFontSizeField scope={scope} label={label}
    {...blockFontSizeField(locale, state.size)} onSelect={change}/>;
  return null;
}

/** @param props - A selection-scoped picker. @returns A repeat action and separately labelled picker with recent colors. */
export function BlockColor({scope,editor,state}: BlockControlProps) {
  const t = useBlockCopy();
  const { value, label } = scope.item;
  const highlight = value === "background";
  const selected = highlight ? state.background : state.color;
  const [{draft,recent},update] = useState(initialBlockPalette);
  const palette = useMemo(() => createBlockPalette(editor,highlight,update),[editor,highlight]);
  const color = draft ?? blockPickerColor(selected,highlight);
  useLayoutEffect(() => palette.setOpen(scope.expanded),[scope.expanded,palette]);
  return <EditorUIColorSplitButton scope={scope} label={t("{label}选项", { label })} color={color} actionLabel={label}
    resetActive={selected === ""} recentColors={recent} resetLabel={t(highlight ? "无高亮" : "默认颜色")}
    icon={highlight ? "textHighlight" : "textColor"} onPreview={palette.preview} onCommit={palette.commit}
    onAction={() => palette.repeat(color)}/>;
}
