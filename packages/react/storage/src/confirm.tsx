import { QuireButton, QuireDialogContent, QuireDialogRoot } from "@quirekit/ui-react";
import type { ConfirmationProps } from "./types";

/** @param props - Destructive action and its consequence. @returns A separate confirmation with an explicit cancel path. */
export function Confirmation({title, message, cancel, action, onConfirm, onClose}: ConfirmationProps) {
  return <QuireDialogRoot open onOpenChange={visible => { if (!visible) onClose(); }}>
    <QuireDialogContent title={title} size="mini" height="auto" data-qk-not-prose="" footer={<>
      <QuireButton variant="soft" onClick={onClose}>{cancel}</QuireButton>
      <QuireButton color="danger" variant="solid" onClick={onConfirm}>{action}</QuireButton>
    </>}>
      <p className="storage-text">{message}</p>
    </QuireDialogContent>
  </QuireDialogRoot>;
}
