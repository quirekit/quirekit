import { instantiateFlowchart, type FlowchartDocument } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { flowLibraryName, readFlowLibrary } from "./format";
import type { FlowLibrary, FlowLibraryItem } from "./types";
import { v4 as uuidv4 } from "uuid";
/** @returns A portable empty library, without storage side effects. */
export function createFlowLibrary():FlowLibrary {return {format:"quirekit-flow-library",version:1,items:[]};}
/** @param current - Existing content. @param imported - Fully validated file. @param identity - Fresh identity source.
 * @returns Atomic append with independent identities; collisions and limits reject the entire import. */
export function appendFlowLibrary(current:FlowLibrary,imported:FlowLibrary,identity:()=>string=()=>uuidv4()):FlowLibrary {
  const source=readFlowLibrary(current),additions=readFlowLibrary(imported);
  return readFlowLibrary({...source,items:[...source.items,...additions.items.map(item=>({...item,id:identity()}))]});
}

/** @param library - Latest validated snapshot. @param draft - Detached source with its new name.
 * @param original - Entry captured at rename time. @returns New snapshot and the item to select once stored. */
export function saveFlowLibraryItem(library: FlowLibrary, draft: Omit<FlowLibraryItem, "id">, original?: FlowLibraryItem) {
  if (original && JSON.stringify(library.items.find(item => item.id === original.id)) !== JSON.stringify(original)) {
    throw new Error("这一项已在其他窗口更新，请重新选择后重命名");
  }
  const item = { ...draft, id: original?.id ?? uuidv4(), name: flowLibraryName(draft.name) };
  const items = original ? library.items.map(current => current.id === item.id ? item : current) : [...library.items, item];
  return { item, library: { ...library, items } };
}

/** @param library - Current snapshot. @param item - Entry confirmed by the user. @returns Remaining immutable items. */
export function removeFlowLibraryItem(library: FlowLibrary, item: FlowLibraryItem): FlowLibrary {
  if (JSON.stringify(library.items.find(current => current.id === item.id)) !== JSON.stringify(item)) {
    throw new Error("这一项已更新，请重新选择后删除");
  }
  return { ...library, items: library.items.filter(current => current.id !== item.id) };
}

/** @param owner - Active editor. @param item - Chosen graph or fragment. @param baseline - Graph when the task opened.
 * @param current - Fresh snapshot immediately before applying a potentially destructive template replacement. */
export function applyFlowLibraryItem(owner: FlowchartEditor, item: FlowLibraryItem, baseline: FlowchartDocument, current: FlowchartDocument): void {
  if (owner.getState().readOnly) throw new Error("当前画布不可编辑");
  if (JSON.stringify(current) !== JSON.stringify(baseline)) throw new Error("画布已改变，请重新打开图形库");
  if (item.kind === "component") owner.insertDocument(item.document);
  else {
    owner.replaceDocument({ ...instantiateFlowchart(item.document, "library-" + uuidv4()), revision: current.revision });
    owner.fit();
  }
}
