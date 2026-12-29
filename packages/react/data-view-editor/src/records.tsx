import { useEffect, useMemo, useRef, useState } from "react";
import { v4 as uuid } from "uuid";
import { blankDataRecord, groupDataSet, queryDataTable, type DataRecord } from "@quirekit/data-view";
import { dataViewMessages, boardCardLimit, boardColumnLimit, dataBoardPage, dataRecordActions, dataRecordOperation,
  optionColor, restoreDataRecordFocus, toggleBoardGroup } from "@quirekit/data-view-editor/controls";
import { QuireButton, QuireIcon, QuireIconButton, QuireMenu, QuireTag, QuireDrawerContent, QuireDrawerRoot, useQuireKitLocale } from "@quirekit/ui-react";
import { DataGrid } from "./table";
import { Cell } from "./cell";
import type { ProjectionProps } from "./types";

/** @param props - Complete row and the host's write receipt. @returns The shared duplicate and remove menu. */
function RecordMenu({row,label,en,locked,apply}: Pick<ProjectionProps,"en"|"locked"|"apply"> & {row:DataRecord;label:string}) {
  const trigger = useRef<HTMLButtonElement>(null);
  /** @param action - Menu intent. Restore focus only after the record collection acknowledges the write. */
  async function select(action:string) {
    if (locked || !apply) return;
    const owner = trigger.current?.closest(".dv-workspace"), operation = dataRecordOperation(action,row);
    if (!owner || !operation || !await apply(() => operation)) return;
    const id = operation.type === "insert-record" ? operation.record.id : null;
    owner.ownerDocument.defaultView?.requestAnimationFrame(() => restoreDataRecordFocus(owner,id));
  }
  return <QuireMenu ariaLabel={label} items={dataRecordActions(en)} onSelect={select}
    trigger={<QuireIconButton ref={trigger} data-dv-record-id={row.id} label={label} disabled={locked} variant="ghost" size="sm">
      <QuireIcon name="moreHorizontal"/>
    </QuireIconButton>}/>;
}

/** @param props - Resolved source, projection and mutation authority. @returns Table or grouped board. */
export function Records(props: ProjectionProps & {search:string; error?: string | undefined}) {
  const {data,view,search,apply,en,locked,change,compact} = props;
  const t = dataViewMessages(en);
  const locale = useQuireKitLocale();
  const [page,select] = useState(0), [columnPage,showColumns] = useState(0);
  const [drag,grab] = useState<string>();
  const [drop,target] = useState<string | null>();
  const [detail,open] = useState<{id:string;anchor:HTMLElement}>();
  const lane = view.type === "board" ? view.groupBy : null;
  useEffect(() => { select(0); showColumns(0); }, [search, data.records.length, view.query, lane]);
  const {groups,table} = useMemo(() => {
    const limit = view.type === "board" ? boardCardLimit : 50;
    const options = {search,limit,offset:page*limit};
    return view.type === "board" ? {groups:groupDataSet(data,view,options),table:null} :
      {groups:[],table:queryDataTable(data,view,options)};
  },[data,view,search,page]);
  const board = dataBoardPage(groups,columnPage);
  const fields = new Map(data.fields.map(field => [field.id,field]));
  const groupField = view.type === "board" && fields.get(view.groupBy);
  const active = data.records.find(row => row.id === detail?.id);
  /** @param row - Canonical record. @param id - Field key. @param multiline - Detail text mode. @returns A single schema-aware cell. */
  function cell(row: DataRecord, id: string, multiline = false) {
    return <Cell field={fields.get(id)!} id={row.id} value={row.values[id] ?? null} apply={apply}
      locale={locale} multiline={multiline} primary={data.primaryFieldId === id}/>;
  }
  /** @param row - Existing record. @returns Context menu and detail controls. */
  function actions(row: DataRecord) {
    const title = String(row.values[data.primaryFieldId] ?? "") || t.untitled;
    const menu = t.recordActionsFor+title;
    return <>
      {apply && <RecordMenu row={row} label={menu} en={en} locked={locked} apply={apply}/>}
      <QuireIconButton label={t.recordDetailsFor+title} data-dv-detail-id={row.id} variant="ghost" size="sm"
        onClick={event => open({id:row.id,anchor:event.currentTarget})}><QuireIcon name="panelRightOpen"/></QuireIconButton>
    </>;
  }
  /** @param key - Preselected lane for a new board card. */
  function add(key:string|null) {
    if (view.type === "board") apply?.(() => ({type:"insert-record",record:blankDataRecord(data,uuid(),{fieldId:view.groupBy,value:key})}));
  }
  return <>
    {view.type === "board" ? <div className="dv-board qk-scrollbars" aria-label={view.name}>{board.columns.map(group => {
      const collapsed = view.collapsedGroups?.includes(group.key);
      const option = groupField && groupField.type === "singleSelect" ? groupField.options.find(item => item.id === group.key) : undefined;
      const label = group.key === null ? t.unassigned : group.label;
      return <section key={group.key ?? ""} className={"dv-column"+(collapsed ? " dv-column-collapsed" : "")+(drag && drop === group.key ? " dv-column-drop" : "")}
        onDragOver={event => { if (drag) { event.preventDefault(); target(group.key); } }} onDragLeave={() => target(undefined)}
        onDrop={event => {
          if (drag && data.records.some(row => row.id === drag)) {
            event.preventDefault();
            apply?.(() => ({type:"set-cell",recordId:drag,fieldId:view.groupBy,value:group.key}));
          }
          grab(undefined); target(undefined);
        }}>
        <header>
          <QuireIconButton label={(collapsed ? t.expand : t.collapse)+label}
            variant="ghost" size="xs" disabled={locked} aria-expanded={!collapsed} onClick={() => change(toggleBoardGroup(view,group.key))}>
            <QuireIcon name={collapsed ? "chevronRight" : "chevronDown"}/>
          </QuireIconButton>
          <QuireTag color={option ? optionColor(option) : "neutral"} variant="soft">{label}</QuireTag>
          <span className="dv-count">{group.total}</span>
          {apply && !collapsed && <QuireIconButton variant="ghost" size="xs" disabled={locked} label={label+t.addToGroup} onClick={() => add(group.key)}>
            <QuireIcon name="plus"/>
          </QuireIconButton>}
        </header>
        {!collapsed && <>
          {group.records.map(row => <article key={row.id} className="dv-card">
            <div className="dv-card-top">
              {apply && <span role="img" aria-label={t.dragCard} draggable={!locked} className="dv-drag"
                onDragStart={event => { grab(row.id); event.dataTransfer.setData("text/plain",row.id); event.dataTransfer.effectAllowed = "move"; }}
                onDragEnd={() => { grab(undefined); target(undefined); }}><QuireIcon name="gripVertical" size={16}/></span>}
              {cell(row,data.primaryFieldId)}{actions(row)}
            </div>
            {[...view.visibleFieldIds.filter(id => id !== data.primaryFieldId && id !== view.groupBy),...apply ? [view.groupBy] : []].map(id =>
              <div className="dv-card-field" key={id}>{view.showFieldNames !== false && <small>{fields.get(id)!.name}</small>}{cell(row,id)}</div>)}
          </article>)}
          {!group.records.length && <p className="dv-empty">{t.noRecords}</p>}
          {apply && <QuireButton data-dv-add-record className="dv-board-add" variant="ghost" disabled={locked} leading={<QuireIcon name="plus"/>}
            aria-label={label+t.addCardToGroup} onClick={() => add(group.key)}>{t.addRecord}</QuireButton>}
        </>}
      </section>;
    })}</div> : table && <DataGrid {...props} view={view} result={table} actions={actions} page={page} select={select}/>}
    {view.type === "board" && (page > 0 || board.nextCards || board.paged) && <div className="dv-page">
      <span>{t.cardPage(page+1,boardCardLimit)}</span>
      <QuireButton variant="ghost" disabled={!page} onClick={() => select(page-1)}>{t.previousCards}</QuireButton>
      <QuireButton variant="ghost" disabled={!board.nextCards} onClick={() => select(page+1)}>{t.nextCards}</QuireButton>
      {board.paged && <>
        <QuireButton variant="ghost" disabled={!columnPage} onClick={() => {showColumns(columnPage-1);select(0);}}>
          {t.previousColumns(boardColumnLimit)}
        </QuireButton>
        <QuireButton variant="ghost" disabled={!board.nextColumns} onClick={() => {showColumns(columnPage+1);select(0);}}>
          {t.nextColumns(boardColumnLimit)}
        </QuireButton>
      </>}
    </div>}
    {!!search && !table && <p className="dv-search-summary" role="status">{t.matchingRecords(groups.reduce((count,group) => count+group.total,0))}</p>}
    {active && detail && <QuireDrawerRoot open side="end" dragEnabled={false} closeOnEscape={!props.pending}
      closeOnInteractOutside={false} finalFocusEl={() => detail.anchor} onOpenChange={visible => { if (!visible) open(undefined); }}>
      <QuireDrawerContent title={String(active.values[data.primaryFieldId] ?? "") || t.untitledRecord}
        description={t.all+" "+t.fieldCount(data.fields.length)+" · "+(apply ? t.immediate : t.readOnly)}
        showClose={!props.pending} size="medium">
        <div className="dv-workspace dv-record-details" data-qk-not-prose="">
          {props.error && <p className="dv-error" role="alert">{props.error}</p>}
          <dl className="dv-record-fields">{data.fields.map(field => <div key={field.id} className="dv-record-field">
            <dt>{field.name}</dt><dd>{cell(active,field.id,true)}</dd>
          </div>)}</dl>
        </div>
      </QuireDrawerContent>
    </QuireDrawerRoot>}
  </>;
}
