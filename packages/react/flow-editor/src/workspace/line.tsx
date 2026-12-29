import { flowEdgeEditItems, flowEditorText, flowLineMenu, flowMarkerPath, localizeFlowEntries,
  type FlowStyleGroup, type FlowStyleOption } from "@quirekit/flow-editor/controls";
import { QuireIcon, QuireMenu, QuireMenuItems, QuireMenuRadioGroup, QuireMenuRadioItem, QuireMenuSeparator,
  QuireMenuSubmenu, QuireToolbarDisclosure, type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { FlowScope } from "./types";

/** @param props - Canonical line and marker paths. @returns Compact edge preview. */
function Preview({ option }: { option: FlowStyleOption }) {
  return <svg className="qk-flow-style-preview" viewBox="0 0 80 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
    <path d={option.path} strokeWidth={option.width ?? 1.5} strokeDasharray={option.dashed ? "6 4" : undefined} />
    {[option.start, option.end].map((marker, index) => marker && <g key={index} transform={index ? "translate(74 12) scale(-1 1)" : "translate(6 12)"}>
      <path d={flowMarkerPath(marker)} strokeWidth="1.2" fill={["block", "diamond", "circle"].includes(marker) ? "currentColor"
        : marker.endsWith("-hollow") ? "var(--qk-color-surface-page)" : "none"} />
      {marker.startsWith("er-zero-") && <circle cx="19" cy="0" r="3" fill="var(--qk-color-surface-page)" strokeWidth="1.2" />}
    </g>)}
  </svg>;
}

/** @param props - Current selection and toolbar ownership. @returns Grouped line settings. */
export function Line({ scope }: { scope: QuireKitToolbarRendererScope }) {
  const { state, locale, engine } = scope.context as FlowScope;
  const t = flowEditorText.bind(null, locale), selected = JSON.stringify(state!.selectedIds);
  /** @param value - Id of the chosen line command. */
  function select(value: string): void {
    if (!scope.disabled && selected === JSON.stringify(engine?.getState().selectedIds)) scope.execute(value);
    scope.setExpanded(false);
  }
  /** @param group - Radio control choices. @param main - Include the selected preview. @returns One submenu. */
  function submenu(group: FlowStyleGroup, main: boolean) {
    const current = group.options.find(option => option.value === group.selected);
    const label = t(group.value === "arrows" ? "箭头" : group.value === "crossing" ? "交叉处理" : group.label);
    return <QuireMenuSubmenu key={group.value} width="280px" trigger={!main ? label : <span className="qk-flow-line-menu__group qk-layout-row">
      <span>{label}</span>{current ? <Preview option={current} /> : <span className="qk-flow-line-menu__mixed" aria-hidden="true">—</span>}</span>}>
      <QuireMenuRadioGroup value={group.selected} label={t(group.label)} onValueChange={select}>
        {group.options.map(option => <QuireMenuRadioItem key={option.value} value={option.value} disabled={scope.disabled}
          closeOnSelect trailing={<Preview option={option} />}>{t(option.label)}</QuireMenuRadioItem>)}
      </QuireMenuRadioGroup>
    </QuireMenuSubmenu>;
  }
  const groups = scope.expanded && flowLineMenu(state!.selectedStyle);
  return <QuireMenu open={scope.expanded} ariaLabel={scope.item.label} width="256px" onOpenChange={scope.setExpanded}
    trigger={<QuireToolbarDisclosure label={scope.item.label} disabled={scope.disabled} expanded={scope.expanded} toggleOnClick={false}
      indicator onExpandedChange={scope.setExpanded}><QuireIcon name={scope.item.icon ?? "spline"} /></QuireToolbarDisclosure>}>
    {groups && <>{groups.primary.map(group => submenu(group, true))}<QuireMenuSeparator />
      <QuireMenuSubmenu width="240px" trigger={t("更多设置")}>{groups.advanced.map(group => submenu(group, false))}
        <QuireMenuSeparator /><QuireMenuItems items={localizeFlowEntries(flowEdgeEditItems(), locale)} onSelect={select} />
      </QuireMenuSubmenu></>}
  </QuireMenu>;
}
