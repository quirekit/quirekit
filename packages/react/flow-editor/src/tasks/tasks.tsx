import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { QuireDialogContent, QuireDialogRoot } from "@quirekit/ui-react";
import { flowEditorText, guardFlowDialogEscape } from "@quirekit/flow-editor/controls";
import { ObjectSettings } from "../workspace/object";
import type { PanelProps } from "../workspace/types";
import { Templates } from "./templates";
import { Library } from "./library";
import { Media } from "./media";
import { FlowTextDialog } from "./text/dialog";
import { Export } from "./export";
import { Pages } from "./pages";

/** @param props - Single task lifetime. @returns Accessible editor-owned modal surface. */
export function Tasks(props: PanelProps) {
  const { task, scope, close } = props;
  const ready = useMenuTaskReady();
  if (task === "rich-text" || task === "edit-members") return <FlowTextDialog {...props} ready={ready} />;
  return <QuireDialogRoot open={ready} onEscapeKeyDown={guardFlowDialogEscape} onOpenChange={open => { if (!open) close(); }}>
    {task === "templates" ? <Templates {...props} /> : task.startsWith("library") ? <Library {...props} />
      : task.startsWith("media-") ? <Media {...props} />
      : task.startsWith("export-") ? <Export {...props} />
      : task === "page-setup" ? <Pages {...props} /> : <QuireDialogContent title={flowEditorText(scope.locale, "图形属性")} size="small" height="auto">
        <ObjectSettings context={scope} geometry={task === "open-geometry"} execute={payload => scope.execute("object", payload)} close={close} />
      </QuireDialogContent>}
  </QuireDialogRoot>;
}
