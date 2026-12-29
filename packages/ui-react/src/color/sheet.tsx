import { Drawer } from "@ark-ui/react/drawer";
import { panelCloseClass, revealColorInput } from "@quirekit/ui/shared";
import { useLayoutEffect, useMemo, useRef } from "react";
import { QuireDrawerContent, QuireDrawerCloseTrigger, QuireDrawerRoot } from "../drawer/drawer";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { useBottomBounds } from "../shared/use-bottom-bounds";
import { PaletteBack } from "./editor";
import type { QuireColorPickerSheetProps } from "./types";

/** @param props - Color navigation and its trigger. @returns One drawer for both levels. */
export function QuireColorPickerSheet({ open, editor, anchorEl, title, busy = false, portalled, portalTarget,
  onBack, onOpenChange, onExitComplete, children, footer }: QuireColorPickerSheetProps) {
  const text = useQuireKitMessages("drawer");
  const header = useRef<HTMLElement>(null);
  const owner = useMemo(() => ({
    /** @returns The owning document's anchor, or the sheet itself for programmatic openings. */
    get current() { return anchorEl?.() ?? header.current; }
  }), [anchorEl]);
  const bounds = useBottomBounds(owner, open);
  useLayoutEffect(() => { if (open && editor) revealColorInput(header.current); }, [bounds, open, editor]);
  const previous = useRef(editor);
  useLayoutEffect(() => {
    if (previous.current === editor) return;
    previous.current = editor;
    if (open) header.current?.closest('[role="dialog"]')?.querySelector<HTMLElement>(
      editor ? ".qk-color-picker__back" : ".qk-color-picker__more"
    )?.focus({ preventScroll: true });
  }, [open, editor]);

  /** Settle the active Ark channel before React detaches its blur listener. */
  function back() {
    const dialog = header.current?.closest('[role="dialog"]');
    dialog?.querySelector<HTMLInputElement>(".qk-color-picker__inputs input:focus")?.blur();
    onBack();
  }

  const heading = <header ref={header} className="qk-task-panel__header qk-task-panel__header--bottom">
    {editor && <PaletteBack disabled={busy} onClick={back} />}
    <Drawer.Title hidden={editor} className="qk-drawer__title">{title}</Drawer.Title>
    <QuireDrawerCloseTrigger disabled={busy} aria-label={text.close} className={panelCloseClass}><QuireIcon name="close" /></QuireDrawerCloseTrigger>
  </header>;
  return <QuireDrawerRoot side="bottom" dragEnabled={false} open={open} onOpenChange={onOpenChange}
    {...(onExitComplete && { onExitComplete })} {...(anchorEl && { finalFocusEl: anchorEl })}
    onCloseRequest={request => {
      if (busy) request.preventDefault();
      else if (editor && request.reason === "escape") {
        request.preventDefault();
        back();
      }
    }}>
    <QuireDrawerContent title={title} header={heading} footer={footer} style={bounds} contentInert={!open} className="qk-layout-color-sheet"
      portalled={portalled ?? true} {...(portalTarget && { portalTarget })}>{children}</QuireDrawerContent>
  </QuireDrawerRoot>;
}
