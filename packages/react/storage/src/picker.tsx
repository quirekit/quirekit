import { useEffect, useMemo, useRef } from "react";
import { createStoragePickerSession, type StorageSelection } from "@quirekit/storage/workspace";
import { useEditorTask } from "@quirekit/editor-ui-react";
import { useQuireKitLocale } from "@quirekit/ui-react";
import { connectedWorkspace } from "./picker/connection";
import { PickerView } from "./picker/view";
import { useStorageSession } from "./session";
import type { PickerViewProps, StoragePickerProps } from "./types";

/** @param props - Either a host connection or a workspace. @returns The same native browser and destination checks for both APIs. */
export function StoragePicker(props: StoragePickerProps) {
  const source = "workspace" in props ? props.workspace : props.connection;
  const workspace = useMemo(() => "records" in source ? source : connectedWorkspace(source), [source]);
  if ("workspace" in props) return <PickerHost {...props}/>;
  const {connection, directory, onCancel, onSelect, ...options} = props;
  return <PickerHost {...options} workspace={workspace} direct start={{connection:"connected", path:directory ?? ""}}
    onClose={onCancel} onSelect={({record, ...selection}) => onSelect(selection)}/>;
}

/** @param props - One set of immutable navigation inputs and mutable host events. @returns A subscribed picker for the current document. */
function PickerHost(props: PickerViewProps) {
  const inherited = useQuireKitLocale(), locale = props.locale ?? inherited;
  const { workspace, mode, fileName, start } = props;
  const key = JSON.stringify([mode, fileName, start?.connection, start?.path, props.accept]);
  const task = useEditorTask(workspace);
  const current = useRef({props, locale, task});
  useEffect(() => { current.current = {props, locale, task}; });

  /** @param selection - Confirmed, conditionally writable target. Do not continue after the host switches documents. */
  function publish(selection: StorageSelection) {
    const host = current.current;
    if (!host.props.busy) void host.task.run(() => host.props.onSelect(selection));
  }

  const session = useStorageSession(workspace,key,state => createStoragePickerSession(current.current.props,
    {get value() {return current.current.locale;}}, publish, () => current.current.props.onClose(), state));

  return session && <PickerView {...props} session={session} locale={locale} onSelect={publish}
    errorText={task.error || props.errorText || ""} locked={session.working.value || task.busy || !!props.busy}/>;
}
