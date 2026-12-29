import { useCallback, useLayoutEffect, useRef } from "react";
import { closesToolbarOverflow, hideLineEdgeSeparators, quireKitEditorIconData, type QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { QuireButton } from "../button/button";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger } from "../popover/popover";
import { QuireTaskPanel } from "../tasks/panel";
import { QuireToolbarDisclosure } from "./disclosure";
import type { QuireToolbarProps, ToolbarConfig } from "./types";

/** @param props - Overflow entries and frozen panel presentation. @returns A secondary toolbar with a separate tab stop. */
export function ToolbarMore({ items, config, parent, open, mobile, change, mount }: {
  items: readonly QuireKitToolbarEntry[]; config: ToolbarConfig; parent: QuireToolbarProps; open: boolean; mobile: boolean;
  change: (open: boolean) => void; mount: (node: HTMLElement | null) => void;
}) {
  const { Toolbar, renderers, context, renderItem, renderContent, onOpenChange, onExecute } = config;
  const label = useQuireKitMessages("toolbar").more;
  const cancel = useQuireKitMessages("actionSheet").cancel;
  const unit = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement | null>(null);
  const current = useRef(parent);
  useLayoutEffect(() => { current.current = parent; });
  const capture = useCallback((node: HTMLElement | null) => {
    panel.current = node;
    mount(node);
    current.current.onOverflowContentElementChange?.(node);
  }, [mount]);
  useLayoutEffect(() => {
    if (!open || mobile) return;
    const frame = requestAnimationFrame(() => {
      const content = panel.current?.querySelector<HTMLElement>(".qk-toolbar__content");
      if (content) hideLineEdgeSeparators(content);
    });
    return () => cancelAnimationFrame(frame);
  }, [items, open, mobile]);
  /** @param next - Requested panel state. */
  function toggle(next: boolean) {
    if (open === next) return;
    change(next);
    parent.onOverflowOpenChange?.(next, unit.current?.querySelector("button") ?? null);
  }
  const trigger = <QuireToolbarDisclosure label={label} toggleOnClick={false} popup="dialog" expanded={open} onExpandedChange={toggle}>
    <QuireIcon data={quireKitEditorIconData.moreHorizontal} />
  </QuireToolbarDisclosure>;
  const nested = <Toolbar label={label} items={items} {...{ renderers, context, renderItem, renderContent, onOpenChange }}
    popupPresentation={config.popupPresentation ?? "anchored"}
    mode={mobile ? "mobile" : "desktop"} orientation={mobile ? "vertical" : "horizontal"} overflow="visible" align="start"
    className={mobile ? "qk-toolbar--overflow-sheet" : "qk-toolbar--overflow-panel"} onExecute={event => {
      onExecute?.(event); if (closesToolbarOverflow(event)) toggle(false);
    }} />;
  const portal = parent.overflowPortalTarget ? { portalTarget: parent.overflowPortalTarget } : {};
  const shared = { open, onOpenChange: toggle, restoreFocus: parent.overflowRestoreFocus ?? true };
  return <div ref={unit} className="qk-toolbar__unit" data-qk-toolbar-more="">
    {mobile ? <QuireTaskPanel {...shared} {...portal} title={label} presentation="bottom" maxHeight="72dvh" trigger={trigger}
      onContentElementChange={capture}
      footer={<QuireButton variant="soft" className="qk-task__target w-full" onClick={() => toggle(false)}>{cancel}</QuireButton>}>
      {nested}</QuireTaskPanel>
      : <QuirePopoverRoot {...shared} placement="bottom-end">
        <QuirePopoverTrigger asChild>{trigger}</QuirePopoverTrigger>
        <QuirePopoverContent {...portal} ref={capture} aria-label={label} showArrow={false} className="qk-toolbar__overflow-popover">
          {nested}
        </QuirePopoverContent>
      </QuirePopoverRoot>}
  </div>;
}
