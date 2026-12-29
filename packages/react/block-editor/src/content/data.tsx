import { lazy, memo, Suspense, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@quirekit/core-react";
import { bindBlockDataViews, type BlockDataViewEntry, type BlockDataViewSnapshot } from "@quirekit/block-editor/controls";
import { useBlockCopy } from "../workspace/copy";

const Inline = lazy(() => import("@quirekit/data-view-editor-react").then(module => ({default:module.DataViewInline})));

/** @param props - Provider-preserving portal for one source revision. @returns Direct editing with parent undo. */
const Table = memo(function Table({state}: {state: BlockDataViewSnapshot}) {
  const t = useBlockCopy();
  if (!state.value) return <p role="status">{t("多维表格格式暂不支持，原始数据已保留。")}</p>;
  return <Suspense fallback={null}>
    <Inline value={state.value} commit={state.commit} readOnly={!!state.readOnly}
      {...state.undo && {undo:state.undo}} {...state.redo && {redo:state.redo}}/>
  </Suspense>;
});

/** @param props - Mounted document. @returns Retained multi-view tables with mapped commit targets. */
export function BlockDataViews({editor}: {editor: Editor}) {
  const [entries, setEntries] = useState<readonly BlockDataViewEntry[]>([]);
  useLayoutEffect(() => bindBlockDataViews(editor, setEntries), [editor]);
  return entries.map(entry => createPortal(<Table state={entry.state}/>,entry.surface.dom,entry.key));
}
