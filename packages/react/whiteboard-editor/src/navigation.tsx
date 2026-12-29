import { useState } from "react";
import {
  QuireButton, QuireIcon, QuireIconButton, QuireDialogContent, QuireDialogRoot, QuireMenu, QuireAlert, type QuireKitMenuEntry,
  QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent
} from "@quirekit/ui-react";
import { type WhiteboardRecoveryState, whiteboardErrorMessage, whiteboardMessages, whiteboardMenu } from "@quirekit/whiteboard-editor/controls";

/** @param props - File operations and the inspected local checkpoint. @returns One menu and an explicit discard confirmation. */
export function BoardMenu({ files, utilities, snapshot, locale, disabled, select, restore, discard, download }: {
  /** File actions for this layout. */ files: readonly QuireKitMenuEntry[];
  /** Commands shared with the desktop toolbar. */ utilities: QuireKitMenuEntry[];
  /** Storage and permissions. */ snapshot: WhiteboardRecoveryState | undefined;
  /** Current interface language. */ locale: string;
  /** No storage mutation during loading or read-only display. */ disabled: boolean;
  /** @param value - Selected host or board command. */ select: (value: string) => void;
  /** Restore into the live workspace. */ restore: () => void;
  /** Discard the observed version only. */ discard: () => void;
  /** Export this checkpoint. */ download: () => void;
}) {
  const [open, toggle] = useState(false);
  const [confirming, confirm] = useState(false);
  const state = snapshot?.state, error = snapshot?.error || (state?.candidate && state.error);
  const menu = whiteboardMenu(files, utilities, state, locale, disabled);
  const text = whiteboardMessages(locale);
  if (!menu.items.length) return null;
  /** @param value - One operation. Only discard needs confirmation. */
  function activate(value: string): void {
    menu.activate(value, { restore, download, discard: () => confirm(true), select });
  }
  return <div className="qk-whiteboard-editor__menu">
    <QuireTooltipRoot placement="bottom" disabled={open}>
      <QuireMenu items={menu.items} ariaLabel={menu.label} lang={locale} open={open} onOpenChange={toggle} onSelect={activate}
        trigger={<QuireTooltipTrigger asChild>
          {menu.pending ? <QuireButton variant="ghost" color="primary" leading={<QuireIcon name="fileClock"/>}>{menu.label}</QuireButton>
            : <QuireIconButton variant="ghost" label={menu.label}><QuireIcon name={menu.icon}/></QuireIconButton>}
        </QuireTooltipTrigger>}/>
      <QuireTooltipContent content={menu.label}/>
    </QuireTooltipRoot>
    {confirming && state?.candidate && <QuireDialogRoot open onOpenChange={confirm}>
      <QuireDialogContent className="qk-whiteboard-overlay" size="mini" height="auto" title={text.discardDraft} footer={<>
        <QuireButton variant="ghost" onClick={() => confirm(false)}>{text.cancel}</QuireButton>
        <QuireButton variant="solid" color="danger" disabled={disabled} onClick={() => { confirm(false); discard(); }}>{text.confirmDiscard}</QuireButton>
      </>}>
        <p className="qk-whiteboard-page-prompt">{text.discardWarning}</p>
        <time className="qk-whiteboard-draft-time" dateTime={new Date(state.candidate.updatedAt).toISOString()}>
          {new Date(state.candidate.updatedAt).toLocaleString(locale)}
        </time>
      </QuireDialogContent>
    </QuireDialogRoot>}
    {!!error && <QuireAlert className="qk-whiteboard-editor__error" color="danger" role="alert"
      description={whiteboardErrorMessage(error,locale,"storageUnavailable")}/>}
  </div>;
}
