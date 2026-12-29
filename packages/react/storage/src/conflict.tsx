import { projectStorageConflict } from "@quirekit/storage/workspace";
import { QuireButton, QuireCollapsible, QuireDescriptions, QuireDialogRoot, QuireDialogContent, QuireFileIcon, QuireLocaleProvider, QuirePopconfirm, useQuireKitLocale } from "@quirekit/ui-react";
import type { StorageConflictProps } from "./types";

/** @param props - Observed conflict. @returns Explicit choices without automatic overwrites. */
export function StorageConflict(props: StorageConflictProps) {
  const inherited = useQuireKitLocale(), locale = props.locale ?? inherited;
  const { current, busy = false, errorText = "", onChoose } = props;
  const view = projectStorageConflict({ ...props, locale });
  const close = "onClose" in props ? props.onClose : props.onCancel;
  const details = view.facts.length ? <QuireDescriptions items={view.facts} columns={1}/> : null;
  return <QuireLocaleProvider locale={locale.startsWith("zh") ? "zh-CN" : "en"}>
    <QuireDialogRoot open closeOnInteractOutside={false} onOpenChange={visible => { if (!visible && !busy) close(); }}>
      <QuireDialogContent title={view.title} size="mini" height="auto"
        busy={busy} errorText={errorText} data-qk-not-prose="" footer={<>
          {current ? <QuireButton variant="soft" disabled={busy} onClick={close}>{view.cancel}</QuireButton>
            : <QuireButton variant="soft" disabled={busy} onClick={() => onChoose("recreate", current)}>{view.recreate}</QuireButton>}
          <QuireButton color="primary" variant="solid" disabled={busy} onClick={() => onChoose("save-copy", current)}>{view.primary}</QuireButton>
        </>}>
        <div className="storage-conflict">
          <div className="storage-conflict__file">
            <QuireFileIcon name={view.name} size={28} className="storage-conflict__icon"/>
            <div>
              <strong>{view.parent ? view.parent + " / " : ""}{view.name}</strong>
              <p className="storage-conflict__hint">{view.hint}</p>
            </div>
          </div>
          {current ? <QuireCollapsible key={current.version ?? current.path} title={view.options} disabled={busy}
            indicatorPlacement="inline" variant="plain" size="md">
            {details}
            <div className="storage-conflict__actions">
              {view.actions.map(item => <QuirePopconfirm key={item.choice} title={item.question} description={item.warning}
                confirmLabel={item.confirm} disabled={busy} danger placement="top" onConfirm={() => onChoose(item.choice, current)}>
                <QuireButton color={item.choice === "overwrite" ? "danger" : "neutral"} variant="soft" disabled={busy}>{item.label}</QuireButton>
              </QuirePopconfirm>)}
            </div>
          </QuireCollapsible> : details}
        </div>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireLocaleProvider>;
}
