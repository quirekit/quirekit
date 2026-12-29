import { useMemo, useState } from "react";
import { commitBlockTableFill, applyBlockTableStyle, blockTableGallery, blockTablePreviewCells,
  blockTableStyleChoices, type BlockTableToolbarContext } from "@quirekit/block-table";
import { translateBlockText } from "@quirekit/block-editor/controls";
import { QuireCheckbox, QuireColorPicker, QuireIcon, QuirePresetGallery, QuireToolbarColorPickerDisclosure,
  type QuireKitToolbarRendererScope } from "@quirekit/ui-react";

/** @param props - Captured table and toolbar. @returns A preset gallery previewing only source-backed styles. */
export function TableStyles({scope}: {scope: QuireKitToolbarRendererScope}) {
  const {editor,target,heading,locale} = scope.context as BlockTableToolbarContext;
  const {look,selected,previews} = useMemo(() => blockTableGallery(editor,target),[editor,target]);
  const t = (source: string) => translateBlockText(locale,source);
  const items = blockTableStyleChoices.map(item => ({value:item.value,label:t(item.label)}));
  return <div data-block-table-style-panel="" className="qk-layout-panel qk-layout-picker">
    <QuirePresetGallery label={t("表格样式")} hideLabel items={items} value={selected} maxColumns={3} minItemWidth="88px"
      onSelect={key => {
        const choice = items.find(item => item.value === key);
        if (choice && applyBlockTableStyle(editor,target,choice.value)) { scope.setExpanded(false); editor.commands.focus(); }
      }}
      renderPreview={({item}) => {
        const preview = previews.get(items.find(entry => entry.value === item.value)!.value)!;
        return <svg viewBox="-2 -2 100 68" role="img" aria-label={item.label} focusable="false" className="qk-layout-preview">
          {blockTablePreviewCells(preview).map(cell => <g key={cell.row+"-"+cell.column}>
            <rect x={cell.x} y={cell.y} width={32} height={16} fill={cell.fill ? "var(--qk-color-surface-subtle)" : "none"}/>
            <path d={"M"+(cell.x+7)+" "+(cell.y+8)+"h18"} stroke="var(--qk-color-text-tertiary)" strokeWidth={cell.bold ? 2.5 : 1.25} strokeLinecap="round"/>
            {cell.edges.map(d => <path key={d} d={d} stroke="var(--qk-color-border-strong)" strokeWidth={0.75} fill="none"/>)}
          </g>)}
        </svg>;
      }}/>
    <div className="qk-layout-picker-footer">
      <QuireCheckbox label={t("表头行")} checked={look.firstRow} onCheckedChange={checked => heading("firstRow",checked===true)}/>
      <QuireCheckbox label={t("标题列")} checked={look.firstColumn} onCheckedChange={checked => heading("firstColumn",checked===true)}/>
    </div>
  </div>;
}

/** @param props - Captured cells and picker owner. @returns Single color disclosure with reset and per-session recent colors. */
export function TableFill({scope}: {scope: QuireKitToolbarRendererScope}) {
  const context = scope.context as BlockTableToolbarContext;
  const [draft,setDraft] = useState("#DBEAFE"), [recent,setRecent] = useState<string[]>([]);
  /** @param color - Canonical RGB or reset. */
  function apply(color: string | null): void {
    setRecent(commitBlockTableFill(context,recent,color));
  }
  return <QuireColorPicker label={scope.item.label} resetLabel={translateBlockText(context.locale,"无底色")} value={draft} onValueChange={setDraft} open={scope.expanded}
    onOpenChange={scope.setExpanded} showAlpha={false} recentColors={recent} onCommit={apply} onReset={() => apply(null)}
    boundTrigger={<QuireToolbarColorPickerDisclosure label={scope.item.label}><QuireIcon name="fillColor" accentColor={draft}/></QuireToolbarColorPickerDisclosure>}/>;
}
