import { describe, expect, it } from "vitest";
import { createDataView } from "@quirekit/data-view";
import { dataRecordOperation, dataBoardPage, appendViewFilter, changeViewField, sortDataView, viewSortActions, changeViewAppearance } from "./index";

describe("Data view controls", () => {
  const original = createDataView("controls"), view = original.views[0]!;
  if (original.source.kind !== "inline") throw new Error("Expected inline data");
  const data = original.source.dataset;
  it("publishes an ordered sort and clears only sort keys", () => {
    const sorted = sortDataView(view,"desc:title");
    expect(sorted.query.sort).toEqual([{fieldId:"title",direction:"desc",nulls:"last"}]);
    expect(viewSortActions(data,sorted,true).at(-1)).toMatchObject({label:"Clear sort",disabled:false});
    expect(sortDataView(sorted,"clear")).toEqual(view);
  });
  it("does not interpret an empty numeric filter as zero", () => {
    const field = {id:"amount",type:"number",name:"Amount"} as const;
    expect(appendViewFilter(view,field,"gt","  ",true)).toBe("Enter a filter value.");
    expect(appendViewFilter(view,field,"gt","0")).toMatchObject({query:{filter:{op:"gt",fieldId:"amount",value:0}}});
    expect(appendViewFilter(view,field,"isEmpty","")).toMatchObject({query:{filter:{op:"isEmpty",fieldId:"amount"}}});
  });
  it("reorders projections without replacing the dataset", () => {
    const field = view.visibleFieldIds[0]!;
    const moved = changeViewField(view,field,1);
    expect(moved.visibleFieldIds[1]).toBe(field);
    expect(view.visibleFieldIds[0]).toBe(field);
    expect(changeViewField(moved,field,false).visibleFieldIds).not.toContain(field);
    if (view.type === "table") expect(changeViewAppearance(view,"compact")).toMatchObject({density:"compact"});
  });
});

it("copies hidden and multi-select fields without sharing mutable arrays", () => {
  const tags = ["review","release"];
  const source = {id:"row",values:{title:"Demo",tags}};
  const copy = dataRecordOperation("duplicate",source);
  expect(copy).toMatchObject({type:"insert-record",record:{values:source.values}});
  if (copy?.type !== "insert-record") throw new Error("Expected inserted copy.");
  expect(copy.record.id).not.toBe(source.id);
  expect(copy.record.values.tags).not.toBe(tags);
  expect(dataRecordOperation("delete",source)).toEqual({type:"delete-record",recordId:source.id});
  expect(dataRecordOperation("invalid",source)).toBeUndefined();
});

it("paginates cards only when a visible lane has another page", () => {
  const groups = Array.from({length:9},(_,index) => ({nextOffset:index === 8 ? 50 : null}));
  const first = dataBoardPage(groups,0), end = dataBoardPage(groups,1);
  expect(first.columns).toHaveLength(8);
  expect(first.nextColumns).toBe(true);
  expect(first.nextCards).toBe(false);
  expect(end.columns).toHaveLength(1);
  expect(end.nextColumns).toBe(false);
  expect(end.nextCards).toBe(true);
});
