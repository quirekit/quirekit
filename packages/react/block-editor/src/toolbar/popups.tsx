import { useRef, useState } from "react";
import { applyBlockParagraph, applyBlockUnderline, blockListGallery, blockParagraphFields, blockParagraphInput, blockUnderlineStyles,
  localizeBlockEntries, restoreBlockEditorFocus, type BlockParagraphField } from "@quirekit/block-editor/controls";
import { EditorListPresetGallery, EditorUIUnderlineGallery } from "@quirekit/editor-ui-react";
import { QuireButton, QuireColorPicker, QuireField, QuireInputNumber, QuireSpace, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockControlProps } from "./types";

/** @param props - Popup and selection. @returns Installed document list presets. */
export function BlockList({editor, scope}: BlockControlProps) {
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  const kind = scope.item.value === "bulletList" ? "bullet" : "ordered";
  const {items, selected, scopes, actions, canRestart} = blockListGallery(editor,kind);
  const [start, setStart] = useState("1");
  /** @param accepted - Restore focus only after the command succeeds. */
  function finish(accepted: boolean) {
    if (!accepted) return;
    scope.setExpanded(false);
    restoreBlockEditorFocus(editor);
  }
  return <EditorListPresetGallery label={t(kind === "bullet" ? "项目符号预设" : "编号预设")}
    items={localizeBlockEntries(locale,items)} scopes={localizeBlockEntries(locale,scopes)}
    selected={selected} actions={localizeBlockEntries(locale,actions)}
    onAction={key => finish(key === "none" ? editor.commands.clearBlockList() : editor.commands.continueBlockList())}
    onSelect={value => finish(editor.commands.applyBlockListPreset(value))}>
    {kind === "ordered" && <QuireSpace gap="inline" wrap={false} align="end" block>
      <QuireField label={t("起始编号")} className="qk-layout-grow">
        <QuireInputNumber label={t("起始编号")} value={start} onValueChange={setStart} min={1} step={1}/>
      </QuireField>
      <QuireButton size="sm" disabled={!canRestart || !Number.isInteger(Number(start)) || Number(start) < 1}
        onClick={() => finish(editor.commands.restartBlockList(Number(start)))}>{t("重新编号")}</QuireButton>
    </QuireSpace>}
  </EditorListPresetGallery>;
}

/** @param props - Popup and selection. @returns Independent underline type and color controls. */
export function BlockUnderline({editor, scope, state}: BlockControlProps) {
  const t = useBlockCopy();
  const source = useRef(editor.state.pm);
  const [recent, setRecent] = useState<string[]>([]);
  const color = state.underlineColor;
  const type = blockUnderlineStyles.find(item => item === state.underlineStyle);
  /** @param value - Chosen color or automatic. */
  function change(value: string | null) {
    if (!applyBlockUnderline(editor,source.current,{color:value})) return;
    source.current = editor.state.pm;
    if (value) setRecent([value,...recent.filter(item => item !== value)].slice(0,8));
  }
  return <QuireSpace orientation="vertical" gap="surfaceCompact" className="qk-block-underline-options">
    <EditorUIUnderlineGallery styles={blockUnderlineStyles} {...type && {value:type}} disabled={scope.disabled} onSelect={style => {
      if (!applyBlockUnderline(editor,source.current,{underlineType:style})) return;
      scope.setExpanded(false);
      restoreBlockEditorFocus(editor);
    }}/>
    <div className="qk-block-underline-options__color">
      <span>{t("下划线颜色")}</span>
      <span>{color === null ? t("混合") : color || t("自动")}</span>
      <QuireColorPicker label={t("下划线颜色")} value={color || "#000000"} resetActive={color === ""}
        disabled={scope.disabled || type === "none"} resetLabel={t("自动")} showAlpha={false} showEyedropper={false}
        recentColors={recent} onCommit={change} onReset={() => change(null)}/>
    </div>
  </QuireSpace>;
}

/** @param props - Popup and selection. @returns One undo group for all changed paragraph fields. */
export function BlockParagraph({editor,scope,state}: BlockControlProps) {
  const t = useBlockCopy();
  const source = useRef(editor.state.pm);
  const [changed] = useState(() => new Set<BlockParagraphField>());
  const [draft, setDraft] = useState(() => Object.fromEntries(blockParagraphFields.map(({field}) => [field,blockParagraphInput(state,field)])));
  const [error, setError] = useState("");
  /** Convert the edited values only, guarded by the captured document and selection. */
  function apply() {
    const problem = applyBlockParagraph(editor, source.current, changed, draft);
    if (problem) { setError(problem); return; }
    scope.setExpanded(false);
    restoreBlockEditorFocus(editor);
  }
  return <QuireSpace orientation="vertical" gap="surfaceCompact" className="qk-block-paragraph-settings" aria-label={t("段落设置")}>
    {blockParagraphFields.map(({field,label,min}) => <QuireField key={field} label={t(label)}>
      <QuireInputNumber label={t(label)} value={draft[field] ?? ""} placeholder={t("继承或混合值")} width="100%"
        min={min} max={field === "line" ? 10 : 1000 * 4 / 3} step={field === "line" ? 0.25 : 1}
        onValueChange={value => { changed.add(field); setDraft({...draft,[field]:value}); }}/>
    </QuireField>)}
    {error && <p role="alert">{t(error)}</p>}
    <QuireButton onClick={apply}>{t("应用段落设置")}</QuireButton>
  </QuireSpace>;
}
