import { useLayoutEffect, useState } from "react";
import { captureFlowAlignment, flowAlignmentRows, flowEditorText, flowTextChoices, localizeFlowEntries } from "@quirekit/flow-editor/controls";
import { EditorUIColorSplitButton } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireIcon, QuireInputNumber, QuireToolbar, QuireToolbarGroup, QuireToolbarAction, type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { FlowchartColorTarget } from "@quirekit/flowchart-x6";
import type { FlowScope } from "./types";
import { Line } from "./line";
import { ObjectPanel } from "./object";

/** @param props - Shared color entry. @returns One guarded color control. */
function Color({ scope }: { scope: QuireKitToolbarRendererScope }) {
  const { engine, state, locale } = scope.context as FlowScope;
  const target = scope.item.value as FlowchartColorTarget, label = scope.item.label;
  const [remembered, remember] = useState<string>();
  const color = remembered ?? state!.selectedStyle[target] ?? (target === "fill" ? "#DBEAFE" : "#2563EB");
  const selection = JSON.stringify(state!.selectedIds);
  /** @param next - Chosen color for this channel. */
  function commit(next: string | null): void {
    if (!next || scope.disabled) return;
    remember(next);
    scope.execute({ kind: "color", target, color: next, editor: engine, selection });
  }
  return <EditorUIColorSplitButton scope={scope} label={label} actionLabel={flowEditorText(locale, "应用{label}", { label })}
    icon={scope.item.icon ?? "fillColor"} color={color} onAction={() => commit(color)} onCommit={commit} />;
}

/** @param props - Binding for the alignment menu. @returns Shared rows of alignment and size commands. */
function Alignment({ scope }: { scope: QuireKitToolbarRendererScope }) {
  const { engine, state, locale, revision } = scope.context as FlowScope;
  const live = { editor: engine ?? undefined, state: state!, contentVersion: revision };
  const [owner] = useState(() => captureFlowAlignment(live));
  const valid = owner.current(live, scope.disabled);
  useLayoutEffect(() => { if (!valid) scope.setExpanded(false); }, [valid, scope.setExpanded]);
  return <QuireToolbar label={flowEditorText(locale, "对齐与尺寸")} align="start" overflow="visible">
    <div className="qk-flow-alignment qk-layout-form">
      {localizeFlowEntries(flowAlignmentRows(live.state), locale).map(row =>
        <section key={row.value} className="qk-flow-alignment__section qk-layout-field-tight">
          <strong>{row.label}</strong>
          <QuireToolbarGroup label={row.label}>
            {row.items.map(item => <QuireToolbarAction key={item.value} label={item.label} text={item.text}
              disabled={!valid || item.disabled === true} onActivate={event => {
                if (!owner.allows(live, scope.disabled, item.value)) return;
                scope.execute(item.value, event.nativeEvent);
                scope.setExpanded(false);
              }}>
              {item.icon && <QuireIcon name={item.icon}/>}
            </QuireToolbarAction>)}
          </QuireToolbarGroup>
          {row.value === "dimensions" && <p>{flowEditorText(locale, "采用选中图形的最大宽高")}</p>}
        </section>)}
    </div>
  </QuireToolbar>;
}

/** @param props - Active text style and owner. @returns Selection-aware typography controls. */
function Typography({ scope }: { scope: QuireKitToolbarRendererScope }) {
  const { engine, state, locale } = scope.context as FlowScope;
  const t = flowEditorText.bind(null, locale), style = state!.selectedStyle;
  const [owner] = useState(() => ({ editor: engine, selection: JSON.stringify(state!.selectedIds) }));
  return <div className="qk-flow-text-panel qk-layout-section" role="group" aria-label={t("图形文字属性")}>
    <div className="qk-flow-text-panel__numbers qk-layout-field">
      {([["fontSize", "字号（px）", 10, 72], ["padding", "内边距（px）", 0, 80]] as const).map(([key, label, min, max]) =>
        <QuireField key={key} width="100%" label={t(label)}>{({ controlProps }) => <QuireInputNumber {...controlProps} width="100%"
          label={t(label)} placeholder={t("混合")} min={min} max={max} step={1} smallStep={0.5} disabled={scope.disabled}
          defaultValue={String(style[key] ?? "")} onValueChange={text => {
            const value = Number(text);
            if (text.trim() && value >= min && value <= max) scope.execute({ kind: "typography", ...owner, style: { [key]: value } });
          }} />}</QuireField>)}
    </div>
    {([["bold", "字重"], ["textAlign", "水平对齐"], ["verticalAlign", "垂直对齐"]] as const).map(([key, title]) =>
      <QuireToolbar key={key} label={t(title)} align="start"
        items={flowTextChoices[key].map(([value, label]) => ({ value, label: t(label), text: t(label), kind: "toggle",
          pressed: style[key] === (key === "bold" ? value === "bold" : value) }))}
        onExecute={({ value }) => scope.execute({ kind: "typography", ...owner, style: { [key]: key === "bold" ? value === "bold" : value } })} />)}
    {state!.selectedIds.length === 1 && !state!.selectedShapes.some(shape => ["image", "group", "er-entity", "uml-class"].includes(shape)) &&
      <QuireButton variant="outline" disabled={scope.disabled} leading={<QuireIcon name="textCursorInput" />}
        onClick={() => { scope.execute("rich-text"); scope.setExpanded(false); }}>{t("局部文字格式…")}</QuireButton>}
  </div>;
}

/** Same renderer ids as the shared toolbar schema. */
export const renderers = { color: Color, typography: Typography, object: ObjectPanel, alignment: Alignment, style: Line };
