import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DataField, DataRecord, DataTableView, queryDataTable } from "@quirekit/data-view";
import { dataViewMessages, changeDataColumn, createDataColumnResize, createDataTableNavigation, dataFieldMenu, dataTableLayout, fieldIcon,
  tableSize, type ColumnWidthPreview } from "@quirekit/data-view-editor/controls";
import { QuireButton, QuireEmptyState, QuireIcon, QuireIconButton, QuireMenu, QuirePagination, QuireTable, useQuireKitLocale,
  useQuireNarrowLayout } from "@quirekit/ui-react";
import type { ProjectionProps } from "./types";
import { Cell } from "./cell";

/** @param props - A visible field. @returns Shared sort, statistics and schema commands. */
function Heading({field,view,readOnly,locked,en,apply,change,editField}: ProjectionProps & {field:DataField;view:DataTableView}) {
  const t = dataViewMessages(en);
  const button = useRef<HTMLButtonElement>(null);
  const sort = view.query.sort.find(item => item.fieldId === field.id);
  const label = t.fieldMenu+field.name;
  return <span className="dv-field-entry">
    {readOnly ? <span className="dv-field-heading dv-field-static"><QuireIcon name={fieldIcon(field)} size={16}/>{field.name}</span>
      : <QuireMenu items={dataFieldMenu(field,view,!!apply,en)} ariaLabel={label}
        trigger={<QuireButton ref={button} data-dv-field-entry variant="ghost" size={tableSize(view.density)} disabled={locked} className="dv-field-trigger"
          aria-label={label} leading={<QuireIcon name={fieldIcon(field)}/>}
          trailing={<QuireIcon name={sort ? sort.direction === "asc" ? "arrowUp" : "arrowDown" : "chevronDown"}/>}>
          <span className="dv-field-name">{field.name}</span>
        </QuireButton>}
        onSelect={value => {
          if (locked) return;
          if (value === "edit") { if (apply && button.current) editField(field.id,button.current); }
          else change(changeDataColumn(view,field.id,value));
        }}/>}
  </span>;
}

/** @param props - One bounded window and the complete aggregate result. @returns Accessible table with shared width and focus semantics. */
export function DataGrid(props: ProjectionProps & {view:DataTableView; result:ReturnType<typeof queryDataTable>; actions:(row:DataRecord) => ReactNode;
  page:number; select:(page:number) => void; search:string}) {
  const {view,data,result,actions,en,locked,apply,change,editField,readOnly,page,select} = props;
  const t = dataViewMessages(en);
  const [root,setRoot] = useState<HTMLDivElement | null>(null);
  const compact = useQuireNarrowLayout(root,500), locale = useQuireKitLocale();
  const [preview,setPreview] = useState<ColumnWidthPreview | null>(null);
  const fields = useMemo(() => new Map(data.fields.map(field => [field.id,field])),[data.fields]);
  const {columns,width,minWidth} = dataTableLayout(view,fields,data.primaryFieldId,compact,!apply,preview);
  const size = tableSize(view.density);

  // Capture row and column identities before a write. Only the acknowledged projection can move focus.
  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });
  const navigation = useMemo(() => createDataTableNavigation(() => root, () => latest.current.result.records,
    () => latest.current.view.visibleFieldIds, () => latest.current.pending, () => !latest.current.apply,
    () => new Promise(resolve => requestAnimationFrame(resolve))),[root,data.id,!!apply]);
  useLayoutEffect(() => navigation.cancel,[navigation]);
  useLayoutEffect(() => { if (!props.pending) void navigation.settle(); },[navigation,props.pending]);

  const resize = useMemo(() => createDataColumnResize(() => view,() => locked,next => latest.current.change(next),setPreview),[data,view,locked]);
  useLayoutEffect(() => resize.cancel,[resize]);
  const stats = t.stats;
  return <div ref={setRoot} className="dv-table-surface dv-control-geometry" data-size={size} tabIndex={-1}>
    <QuireTable label={view.name} rows={result.records} columns={columns} rowKey="id" size={size} stickyHeader maxHeight="54vh" minWidth={minWidth}
      renderHeader={({column}) => {
        const field = fields.get(column.id);
        if (!field) return <div className="dv-column-add">
          {apply && <QuireIconButton label={t.addField} variant="outline" size={size} disabled={locked}
            onClick={event => editField("",event.currentTarget)}><QuireIcon name="plus"/></QuireIconButton>}
          <span className="dv-sr-only">{t.recordActions}</span>
        </div>;
        return <div className="dv-column-heading" data-align={column.align}>
          <Heading {...props} field={field}/>
          {!readOnly && <button type="button" className="dv-column-resizer" role="separator" aria-orientation="vertical"
            aria-label={t.resize(field.name)} aria-valuenow={width(field.id)}
            aria-valuetext={width(field.id)+t.pixels} aria-valuemin={80} aria-valuemax={1200} disabled={locked}
            onPointerDown={event => resize.start(event.nativeEvent,field.id,width(field.id),event.currentTarget)}
            onKeyDown={event => resize.key(event.nativeEvent,field.id,width(field.id),event.currentTarget)}/>}
        </div>;
      }}
      renderCell={({row,column}) => fields.has(column.id)
        ? <div data-dv-table-cell="" data-record-id={row.id} data-field-id={column.id}>
            <Cell id={row.id} field={fields.get(column.id)!} value={row.values[column.id] ?? null} primary={column.id === data.primaryFieldId}
              locale={locale} apply={apply} size={size} navigate={navigation.navigate}/>
          </div>
        : <div className="dv-record-actions">{actions(row)}</div>}
      empty={<QuireEmptyState title={props.search ? t.noMatches : t.noRecords}
        scene={props.search ? "search" : "table"} size="sm" illustrated/>}/>
    <footer className="dv-table-footer">
      <span className="dv-spacer"/>
      <span className="dv-result-count" role="status">{t.records(result.total)}</span>
      {Object.entries(view.summaries ?? {}).map(([id,kind]) => {
        const value = result.summaries[id];
        return <span className="dv-statistic" key={id}>{fields.get(id)?.name} · {stats[kind]} <strong>
          {value == null ? "—" : new Intl.NumberFormat(locale,{maximumFractionDigits:8}).format(value)}
        </strong></span>;
      })}
      {result.total > 50 && <QuirePagination count={result.total} pageSize={50} page={page+1} layout={["previous","pages","next"]}
        label={t.recordPages} onPageChange={p => select(p-1)}/>}
    </footer>
  </div>;
}
