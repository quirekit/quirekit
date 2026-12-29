import { useEffect, useRef } from "react";
import { createStorageSaveSession, storageMessages } from "@quirekit/storage/workspace";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireInput, QuireLocaleProvider, useQuireKitLocale } from "@quirekit/ui-react";
import { Confirmation } from "./confirm";
import { useStorageSession } from "./session";
import type { StorageSaveProps } from "./types";

/** @param props - Single-folder task and host receipts. @returns A name prompt with explicit confirmation of existing targets. */
export function StorageSave(props: StorageSaveProps) {
  const inherited = useQuireKitLocale(), locale = props.locale ?? inherited;
  const text = storageMessages(locale);
  const key = JSON.stringify([props.place.connection,props.place.path,props.fileName,props.accept]);
  const current = useRef({props,locale});
  useEffect(() => {current.current = {props,locale};});
  const session = useStorageSession(props.workspace,key,state => createStorageSaveSession({
    ...props, get busy() {return !!current.current.props.busy;}, get locale() {return current.current.locale;}
  }, selection => current.current.props.onSelect(selection), name => current.current.props.onBrowse(name), state));
  if (!session) return null;
  const {name, location, replacing, failure} = session;
  const locked = session.working.value || !!props.busy;

  return <QuireLocaleProvider locale={locale.startsWith("zh") ? "zh-CN" : "en"}>
    <QuireDialogRoot open closeOnInteractOutside={false} onOpenChange={shown => { if (!shown && !locked) props.onClose(); }}>
      <QuireDialogContent as="form" title={text.save} size="small" height="auto" busy={locked}
        data-qk-not-prose="" onSubmit={event => { event.preventDefault(); if (!locked) void session.submit(); }} footer={<>
          {(failure.value || props.errorText) && <p className="storage-picker__error" role="alert">{failure.value || props.errorText}</p>}
          <QuireButton variant="soft" disabled={locked} onClick={props.onClose}>{text.cancel}</QuireButton>
          <QuireButton type="submit" color="primary" variant="solid" busy={locked} disabled={!name.value.trim()}>{text.saveAction}</QuireButton>
        </>}>
        <div className="qk-layout-panel">
          <QuireField label={text.fileName} description={props.saveNotice ?? ""}>{({controlProps}) =>
            <QuireInput {...controlProps} autoFocus autoComplete="off" spellCheck={false} value={name.value} onValueChange={value => {name.value=value;}} disabled={locked}/>}
          </QuireField>
          <QuireField label={text.place}>
            <div className="qk-layout-row">
              <span className="storage-save__place">{location.value}</span>
              <QuireButton size="sm" variant="text" disabled={locked} onClick={() => props.onBrowse(name.value)}>{text.changePlace}</QuireButton>
            </div>
          </QuireField>
        </div>
      </QuireDialogContent>
    </QuireDialogRoot>
    {replacing.value?.entry && <Confirmation title={text.replaceTitle} message={text.replaceHint(replacing.value.entry.name)}
      action={text.replace} cancel={text.cancel} onClose={() => {replacing.value=undefined;}} onConfirm={session.replace}/>}
  </QuireLocaleProvider>;
}
