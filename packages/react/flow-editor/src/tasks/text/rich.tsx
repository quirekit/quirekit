import { useEffect, useState, type SyntheticEvent } from "react";
import { QuireButton, QuireColorPicker, QuireDialogContent, QuireField, QuireIcon, QuireInput,
  QuireInputNumber, QuireTextarea, QuireToggleGroup } from "@quirekit/ui-react";
import { bindFlowTextDraft, createFlowTextDraft, flowCaptionStyle, flowEditorFailure, flowEditorText,
  flowRunStyle, flowTextControls, flowTextPreview } from "@quirekit/flow-editor/controls";
import type { FlowTextPanelProps } from "./types";

/** @param props - Frozen node and live target validation. @returns A caption with locally editable text spans. */
export function RichText({ request, target, locale, close }: FlowTextPanelProps) {
  const [draft, setDraft] = useState(() => createFlowTextDraft(request.node));
  const [actions] = useState(() => bindFlowTextDraft(draft, setDraft));
  const [field, setField] = useState<HTMLTextAreaElement | null>(null);
  const t = flowEditorText.bind(null, locale), { node, composing } = draft;
  const controls = flowTextControls(draft, locale);
  useEffect(() => {
    if (!field) return;
    // Native range changes from selection handles or an assistive command may bypass React's synthetic select.
    const update = () => actions.capture(field);
    field.addEventListener("selectionchange", update);
    return () => field.removeEventListener("selectionchange", update);
  }, [field, actions]);
  /** @param event - Native range owner across keyboard, pointer and focus changes. */
  function capture(event: SyntheticEvent<HTMLTextAreaElement>): void { actions.capture(event.currentTarget); }
  return <QuireDialogContent title={t("局部文字格式")} description={t("选择一段文字，设置字体样式、字号、颜色或链接。")} size="large"
    errorText={flowEditorFailure(locale, draft.error)}
    footer={<><QuireButton variant="outline" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton color="primary" variant="solid" disabled={composing}
        onClick={() => actions.save((text, spans) => target.apply(request, text, spans), close)}>{t("应用文字")}</QuireButton></>}>
    <div className="qk-flow-rich qk-layout-section" onCompositionStart={() => actions.fields({ composing:true })}
      onCompositionEnd={() => actions.fields({ composing:false })}>
      <QuireField label={t("节点文字")} width="100%">{({ controlProps }) => <QuireTextarea {...controlProps} rows={4} value={node.text}
        width="100%" maxLength={10000} ref={setField} onValueChange={actions.edit} onFocus={capture} onSelect={capture}
        onKeyUp={capture} onMouseUp={capture} />}</QuireField>
      <span className="qk-flow-rich__selection qk-layout-caption" role="status">{t(controls.selected ? "选择了一段文字" : "请先选择文字")}</span>
      <div className="qk-flow-rich__controls">
        <QuireToggleGroup label={t("局部文字格式")} items={controls.formats} value={controls.pressed} multiple variant="outline"
          disabled={controls.disabled} onValueChange={actions.toggle} renderItem={item => <><QuireIcon name={item.value} />{item.label}</>} />
        <QuireInputNumber label={t("字号")} value={draft.size} onValueChange={size => actions.fields({ size })}
          min={10} max={72} width="100px" disabled={composing} />
        <QuireButton variant="outline" disabled={controls.sizeDisabled} onClick={actions.size}>{t("应用字号")}</QuireButton>
        <QuireColorPicker value={draft.color} onCommit={color => actions.fields({ color })} label={t("局部文字颜色")} showAlpha={false} allowReset={false} />
        <QuireButton variant="outline" disabled={controls.disabled} onClick={actions.color}>{t("应用颜色")}</QuireButton>
      </div>
      <div className="qk-flow-rich__link">
        <QuireField label={t("链接地址")} width="100%">{({ controlProps }) => <QuireInput {...controlProps} value={draft.link}
          onValueChange={link => actions.fields({ link })} maxLength={2048} placeholder="https://" width="100%" />}</QuireField>
        <QuireButton variant="outline" disabled={controls.disabled || !draft.link} onClick={actions.link}>{t("应用链接")}</QuireButton>
        <QuireButton variant="ghost" disabled={controls.disabled} onClick={actions.unlink}>{t("移除链接")}</QuireButton>
      </div>
      <div className="qk-flow-rich__preview qk-layout-break" aria-label={t("文字预览")} style={flowCaptionStyle(node)}>
        {flowTextPreview(node).map(({ text, format }, index) => <span key={index} style={flowRunStyle(format)}>{text}</span>)}
      </div>
      <div className="qk-flow-rich__secondary"><QuireButton variant="text" disabled={controls.disabled} onClick={actions.clear}>{t("清除局部格式")}</QuireButton>
        {controls.activeLink && <QuireButton variant="text" trailing={<QuireIcon name="externalLink" />} onClick={actions.openLink}>{t("打开链接")}</QuireButton>}</div>
    </div>
  </QuireDialogContent>;
}
