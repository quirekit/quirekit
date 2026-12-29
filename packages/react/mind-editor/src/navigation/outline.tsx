import { useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { QuireButton, QuireContextMenu, QuireIcon, QuireIconButton, QuireInput, QuirePagination, QuireTreeView } from "@quirekit/ui-react";
import { createMindOutline, initialMindOutline, mindEditorOutlineNodes, mindOutlinePage } from "@quirekit/mind-editor/controls";
import type { MindOutlineProps } from "./types";

/** @param props - Current selection and outline commands. @returns Search and editable, expandable topic hierarchy. */
export function Outline(props: MindOutlineProps) {
  const {engine,state,revision,blocked,t,close,contextItems} = props;
  const tree = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const [view,update] = useState(initialMindOutline);
  const [outline] = useState(() => createMindOutline({
    get editor() { return latest.current.engine; },
    get tree() { return tree.current; },
    command: value => latest.current.execute(value),
    report: reason => latest.current.report(reason)
  },update));
  useLayoutEffect(() => { latest.current = props; });
  useLayoutEffect(() => () => outline.dispose(),[outline]);
  useLayoutEffect(() => { outline.refresh(revision); },[outline,engine,revision,blocked]);
  const nodes = useMemo(() => mindEditorOutlineNodes(view.entries,t),[view.entries,t]);
  const selected = state.selectedCount === 1 && state.selectedId ? [state.selectedId] : [];
  const page = mindOutlinePage(view);
  const row: NonNullable<ComponentProps<typeof QuireTreeView>["renderItem"]> = ({node}) => view.renaming === node.id
    ? <input ref={outline.renameField} value={view.draft} data-qk-outline-rename="" className="qk-mind-editor__outline-rename" aria-label={t("editText")} maxLength={10000}
      onChange={event => outline.draft(event.currentTarget.value)}
      onKeyDown={event => { event.stopPropagation(); outline.renameKey(event.nativeEvent); }} onBlur={outline.commit}
      onClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}/>
    : <span className="qk-tree-view__label" onDoubleClick={event => { event.stopPropagation(); outline.rename(node.id); }}>{node.label}</span>;
  return <aside className="qk-mind-editor__outline" aria-label={t("find")}
    onKeyDown={event => { event.stopPropagation(); outline.panelKey(event.nativeEvent); }}>
    <header className="qk-mind-editor__outline-header"><strong>{t("find")}</strong>
      <QuireIconButton inline className="qk-panel-close" label={t("closeFind")} onClick={close}><QuireIcon name="panelLeftClose"/></QuireIconButton>
    </header>
    <QuireInput value={view.query} onValueChange={outline.search} aria-label={t("searchTopics")} placeholder={t("searchPlaceholder")}
      width="100%" clearable onKeyDown={event => outline.searchKey(event.nativeEvent)}/>
    {view.query.trim() ? <>
      <div className="qk-mind-editor__outline-controls">
        <span aria-live="polite">{view.matches.length ? page.position : t("noMatches")}</span>
        {([-1,1] as const).map(step => <QuireIconButton key={step} label={t(step < 0 ? "previousMatch" : "nextMatch")}
          size="sm" variant="ghost" disabled={!view.matches.length || blocked} onClick={() => void outline.step(step)}>
          <QuireIcon name={step < 0 ? "chevronUp" : "chevronDown"}/>
        </QuireIconButton>)}
      </div>
      <div className="qk-mind-editor__outline-scroll"><ul className="qk-mind-editor__results">
        {page.results.map(entry => <li key={entry.id}><QuireButton variant="ghost" color="neutral" disabled={blocked || state.readOnly && entry.hidden}
          aria-current={entry.id === state.selectedId || undefined} title={entry.text} onClick={() => void outline.reveal(entry.id)}>
          {entry.text || t("emptyTopic")}{entry.hidden && <small>{t("collapsedContent")}</small>}
        </QuireButton></li>)}
      </ul></div>
      {view.matches.length > page.pageSize && <div className="qk-mind-editor__outline-controls">
        <QuirePagination size="sm" count={view.matches.length} pageSize={page.pageSize} page={view.page+1}
          onPageChange={outline.page} layout={["previous","compact","next"]} previousLabel={t("previousPage")} nextLabel={t("nextPage")}/>
      </div>}
    </> : <>
      <p className="qk-mind-editor__outline-note">{t("topicCount",{count:view.entries.length})}</p>
      <QuireContextMenu label={t("contextLabel")} items={contextItems} width="300px" onSelect={outline.context} trigger={
        <div ref={tree} className="qk-mind-editor__outline-scroll" onKeyDownCapture={event => {
          outline.treeKey(event.nativeEvent);
          if (event.nativeEvent.cancelBubble) event.stopPropagation();
        }} onContextMenuCapture={event => outline.prepare(event.nativeEvent)}>
          <QuireTreeView label={t("outline")} nodes={nodes} selectedValue={selected} expandedValue={view.expanded}
            onExpandedValueChange={outline.expand} expandOnClick={false} lazyMount unmountOnExit
            onNodeActivate={node => void outline.reveal(node.id)} renderBranch={row} renderItem={row}/>
        </div>}/>
    </>}
    {view.hidden && <p className="qk-mind-editor__outline-note" role="status">{t("collapsedReadOnly")}</p>}
  </aside>;
}
