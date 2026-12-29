import { useRef, useState } from "react";
import { QuireActionSheet, QuireButton, QuireDialogContent, QuireDialogRoot, QuireInput, QuireMenu } from "@quirekit/ui-react";
import type { WhiteboardPageTask } from "@quirekit/whiteboard-editor/controls";

/** @param props - Current page operation. @returns Menu, compact action sheet or explicit dialog. */
export function PageActions({ task }: { task: WhiteboardPageTask }) {
  const initial = useRef(true);
  const [name, setName] = useState("value" in task ? task.value : "");
  /** @param open - Controlled overlay state. */
  function update(open: boolean): void {
    if (!open) task.close();
  }

  if ("items" in task) {
    if (task.kind === "menu") return <QuireMenu open anchorPoint={task.point} items={task.items} ariaLabel={task.label}
      placement={task.placement} width={task.width + "px"} initialFocus="menu" onSelect={task.select} onOpenChange={update}/>;
    return <QuireActionSheet open title={task.name} actions={task.actions} closeOnSelect={false}
      onSelect={task.select} onOpenChange={update}/>;
  }
  const rename = task.kind === "rename";
  return <QuireDialogRoot open restoreFocus={false} closeOnInteractOutside={false} onOpenChange={update}>
    <QuireDialogContent className="qk-whiteboard-overlay" title={task.label} size="mini" height="auto"
      footer={<>
        <QuireButton variant="ghost" onClick={task.close}>{task.cancel}</QuireButton>
        <QuireButton variant="solid" color={rename ? "primary" : "danger"} onClick={() => task.submit(name)}>{task.confirm}</QuireButton>
      </>}>
      {rename ? <form onSubmit={event => { event.preventDefault(); task.submit(name); }}>
        <QuireInput width="100%" value={name} onValueChange={setName} aria-label={task.prompt} placeholder={task.name}
        maxLength={task.limit} autoFocus onFocus={event => {
          if (initial.current) event.currentTarget.select();
          initial.current = false;
        }}/>
      </form> : <p className="qk-whiteboard-page-prompt">{task.prompt}</p>}
    </QuireDialogContent>
  </QuireDialogRoot>;
}
