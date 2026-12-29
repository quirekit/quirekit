import { useEffect, useRef, useState } from "react";
import { QuireDialogRoot } from "@quirekit/ui-react";
import { createFlowTextTarget, guardFlowDialogEscape, type FlowTextRequest } from "@quirekit/flow-editor/controls";
import { RichText } from "./rich";
import { Members } from "./members";
import type { PanelProps } from "../../workspace/types";

/** @param props - Current editor and popup exit state. @returns A dialog only after the source target has been captured. */
export function FlowTextDialog(props: PanelProps & { ready: boolean }) {
  const members = props.task === "edit-members";
  const latest = useRef(props);
  latest.current = props;
  const [target] = useState(() => createFlowTextTarget(() => latest.current.scope.engine, () => latest.current.scope.revision));
  const [request, setRequest] = useState<FlowTextRequest>();
  useEffect(() => {
    let cancelled = false;
    latest.current.scope.run(async () => {
      try {
        const result = await target.open(members ? "edit-members" : "rich-text");
        if (!cancelled) result ? setRequest(result) : latest.current.close();
      } catch (reason) {
        if (!cancelled) { latest.current.close(); throw reason; }
      }
    });
    return () => { cancelled = true; };
  }, [target, members]);
  useEffect(() => {
    if (members && request && !target.active(request)) latest.current.close();
  }, [members, request, target, props.scope.engine, props.scope.state]);
  if (!request) return null;
  return <QuireDialogRoot open={props.ready} onEscapeKeyDown={guardFlowDialogEscape}
    onOpenChange={open => { if (!open) props.close(); }}>
    {members ? <Members locale={props.scope.locale} request={request} target={target} close={props.close} />
      : <RichText locale={props.scope.locale} request={request} target={target} close={() => {
          props.close();
          props.scope.engine?.focus();
        }} />}
  </QuireDialogRoot>;
}
