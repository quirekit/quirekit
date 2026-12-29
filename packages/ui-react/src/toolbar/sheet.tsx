import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toolbarSheetDismissal, type QuireKitToolbarEntry } from "@quirekit/ui/shared";
import { QuireButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";
import { QuireTaskPanel } from "../tasks/panel";
import type { QuireTaskPanelProps } from "../tasks/types";

/** Footer of the bottom sheet a popup body is shown in. */
interface SheetContext {
  /** Element that receives the body's own actions once the footer is mounted. */
  readonly footer: HTMLElement | null;
  /** Marks the body as an unconfirmed draft. @returns Releases the mark. */
  readonly draft: () => () => void;
}
const Sheet = createContext<SheetContext | null>(null);

/** Inputs of one toolbar bottom sheet. */
interface ToolbarSheetProps extends QuireTaskPanelProps {
  /** Entry whose menu rows or popup body the sheet shows. */
  readonly item: QuireKitToolbarEntry;
}

/** @param props - Entry and task panel inputs. @returns Bottom sheet whose footer says whether leaving keeps or gives up changes. */
export function ToolbarSheet({ item, ...props }: ToolbarSheetProps) {
  const cancel = useQuireKitMessages("actionSheet").cancel;
  const done = useQuireKitMessages("toolbar").done;
  const [footer, mount] = useState<HTMLElement | null>(null);
  const [drafts, count] = useState(0);
  const draft = useCallback(() => {
    count(value => value + 1);
    return () => count(value => value - 1);
  }, []);
  const context = useMemo<SheetContext>(() => ({ footer, draft }), [footer, draft]);
  return <Sheet.Provider value={context}>
    <QuireTaskPanel {...props} presentation="bottom" maxHeight="72dvh" footer={<div className="qk-toolbar__sheet-footer">
      <QuireButton variant="soft" onClick={() => props.onOpenChange?.(false)}>
        {drafts > 0 || toolbarSheetDismissal(item) === "cancel" ? cancel : done}</QuireButton>
      <div ref={mount} className="qk-toolbar__sheet-actions" />
    </div>} />
  </Sheet.Provider>;
}

/** Inputs of the confirming actions of a popup body. */
export interface QuireToolbarSheetActionsProps {
  /** Buttons that write the draft; the callback form tells whether a Cancel button already stands beside them. */
  readonly children: ReactNode | ((sheet: boolean) => ReactNode);
}

/**
 * Confirming actions of a popup body. A bottom sheet shows them beside its Cancel
 * button; an anchored popover keeps them where the body places them.
 * @param props - Action buttons.
 * @returns The actions in the sheet footer or in place.
 */
export function QuireToolbarSheetActions({ children }: QuireToolbarSheetActionsProps) {
  const sheet = useContext(Sheet);
  const draft = sheet?.draft;
  useLayoutEffect(() => draft?.(), [draft]);
  const content = typeof children === "function" ? children(!!sheet) : children;
  if (!sheet) return content;
  return sheet.footer && createPortal(content, sheet.footer);
}
