import { memo, useMemo, useRef, useState } from "react";
import { QuireButton, QuireCollapsible, QuireIcon, QuireIconButton, QuireInput,
  QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import { createFlowPalette, flowEditorText, flowGroupOpen, flowPaletteGroups, queryFlowPalette,
  readFlowPaletteFold, saveFlowPaletteFold, toggleFlowGroup } from "@quirekit/flow-editor/controls";
import type { FlowchartPalettePress } from "@quirekit/flowchart-x6";
import type { FlowchartShape } from "@quirekit/flowchart";

type PaletteProps = {
  locale: string; compact?: boolean; disabled: boolean;
  choose: (shape: FlowchartShape) => void; drag?: ((shape: FlowchartShape, event: FlowchartPalettePress) => void) | undefined;
};

/** @param props - Palette mode and shared editor intents. @returns Searchable shape catalog. */
export const Palette = memo(function Palette({ locale, compact, disabled, choose, drag }: PaletteProps) {
  const [palette, update] = useState(createFlowPalette), [folded, setFolded] = useState(readFlowPaletteFold);
  const { query } = palette;
  const root = useRef<HTMLElement>(null);
  const groups = useMemo(() => flowPaletteGroups(locale, query), [locale, query]);
  const t = flowEditorText.bind(null, locale);
  /** @param value - Persist only the viewer preference and return focus to the new toggle. */
  function fold(value: boolean): void {
    saveFlowPaletteFold(value); setFolded(value);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>("[data-palette-toggle]")?.focus());
  }
  if (folded && !compact) return <aside ref={root} className="qk-flow-editor__palette qk-flow-editor__palette--folded" aria-label={t("图形库")}>
    <QuireIconButton label={t("展开图形库")} size="sm" data-palette-toggle onClick={() => fold(false)}><QuireIcon name="panelLeftOpen" /></QuireIconButton>
  </aside>;
  return <aside ref={root} className={compact ? "qk-flow-editor__sheet" : "qk-flow-editor__palette"} aria-label={t("图形库")}>
    <div className="qk-flow-editor__palette-head">
      <QuireInput value={query} onValueChange={value => update(state => queryFlowPalette(state, value))}
        aria-label={t("搜索图形")} placeholder={t("搜索图形")} width="100%" clearable />
      {!compact && <QuireIconButton inline className="qk-panel-close" label={t("收起图形库")} data-palette-toggle onClick={() => fold(true)}>
        <QuireIcon name="panelLeftClose" /></QuireIconButton>}
    </div>
    <div className="qk-flow-editor__palette-groups">
      {groups.map(group => <QuireCollapsible key={group.label} title={t(group.label)} variant="plain"
        className="qk-flow-editor__shape-group" open={flowGroupOpen(palette, group.label)}
        onOpenChange={open => update(state => toggleFlowGroup(state, group.label, open))}
        trigger={<span className="qk-flow-editor__group-label">{t(group.label)}<span aria-hidden="true">{group.shapes.length}</span></span>}>
        <div className="qk-flow-editor__shapes">{group.shapes.map(item =>
          <QuireTooltipRoot placement="right" key={item.shape}>
            <QuireTooltipTrigger asChild>
              <QuireButton aria-label={t("插入{label}", { label: t(item.label) })} variant="ghost" size="sm"
                disabled={disabled} className="qk-flow-editor__shape"
                onPointerDown={event => { if (!compact && !disabled) drag?.(item.shape, event); }}
                onDragStart={event => event.preventDefault()} onClick={() => choose(item.shape)}>
                <svg viewBox={item.viewBox} aria-hidden="true"><path d={item.outline} />
                  {item.detail && <path d={item.detail} className="qk-flow-editor__shape-detail" />}</svg>
              </QuireButton>
            </QuireTooltipTrigger>
            <QuireTooltipContent content={t(item.label)} />
          </QuireTooltipRoot>)}</div>
      </QuireCollapsible>)}
    </div>
    {!groups.length && <p className="qk-flow-editor__palette-hint" role="status">{t("没有匹配的图形")}</p>}
  </aside>;
});
