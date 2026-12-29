import { useMemo, useRef, useState } from "react";
import { quireKitEditorIconData, toolbarMoreEntries, type QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { QuireIcon } from "../../providers/icon";
import { useQuireKitMessages } from "../../providers/context";
import { QuireToolbarDisclosure } from "../disclosure";
import { QuireToolbarSeparator } from "../group";
import { ControlMenu } from "./menu";
import type { ToolbarConfig } from "../types";

/** Inputs of the labelled menu at the end of the row. */
interface ToolbarMoreMenuProps {
  /** Controls the width pushed out of the row. */
  readonly collapsed: readonly QuireKitToolbarEntry[];
  /** Controls that always sit here. */
  readonly fixed: readonly QuireKitToolbarEntry[];
  /** Whether the row before it shows any control. */
  readonly separated: boolean;
  /** Renderers and receivers of the toolbar. */
  readonly config: ToolbarConfig;
  /** The menu or a panel opened from it became visible, or both are closed. */
  readonly onActiveChange: (active: boolean, trigger: HTMLElement | null) => void;
}

/** @param props - Controls outside the row. @returns The labelled "more" menu. */
export function ToolbarMoreMenu({ collapsed, fixed, separated, config, onActiveChange }: ToolbarMoreMenuProps) {
  const label = useQuireKitMessages("toolbar").more;
  const [open, change] = useState(false);
  const unit = useRef<HTMLDivElement>(null);
  const items = useMemo(() => toolbarMoreEntries(collapsed, fixed), [collapsed, fixed]);
  return <div ref={unit} className="qk-toolbar__unit" data-qk-toolbar-more="">
    {separated && <QuireToolbarSeparator />}
    <ControlMenu label={label} items={items} open={open} onOpenChange={change} config={config}
      onActiveChange={active => onActiveChange(active, unit.current?.querySelector("button") ?? null)}
      trigger={<QuireToolbarDisclosure label={label} text={label} tooltip={false} toggleOnClick={false} expanded={open} onExpandedChange={change}
        indicator={<QuireIcon data={quireKitEditorIconData.chevronDown} />} />} />
  </div>;
}
