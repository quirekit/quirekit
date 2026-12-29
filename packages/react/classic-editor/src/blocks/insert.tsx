import { useState } from "react";
import { EditorUIBlockInsertSearch } from "@quirekit/editor-ui-react";
import { QuireMenuGroup, QuireMenuItem, QuireMenuSeparator, QuireIcon } from "@quirekit/ui-react";
import { classicBlockInsertGroups, matchesClassicBlockPreset } from "@quirekit/classic-editor/shared";
import type { ClassicBlockPreset } from "@quirekit/classic-editor/shared";
import type { ClassicRibbonProps } from "../types";
import type { ClassicBlockChoice, ClassicBlockMenu, Rail } from "./types";

/** @param props - Current insertion lease and available document contributions.
 * @returns Preset grid and searchable insert commands. */
export function BlockInsert({editor,rail,side,locale,presets,feature,execute}: Pick<ClassicRibbonProps,"editor"> & {
  rail:Rail; side:"before"|"after"|undefined; locale:"en"|"zh-CN"; presets:readonly ClassicBlockPreset[];
  feature:ClassicBlockMenu|undefined|null; execute:(choice?:ClassicBlockChoice)=>void;
}) {
  const [query,setQuery] = useState("");
  const target = rail.insertionTarget(side);
  if (!target) return null;
  const english = locale === "en";
  const choices: ClassicBlockChoice[] = [...presets.filter(item => matchesClassicBlockPreset({label:item.label[locale],value:item.id},query)).map(item => {
    const content = item.createContent({editor});
    const apply = (check:boolean) => !!content && (check ? editor.can() : editor.commands).insertBlockAt({...target,content});
    return {value:item.id,label:item.label[locale],icon:item.icon,disabled:!apply(true),run:()=>apply(false)};
  }), ...feature?.insert(target,query) ?? []];
  const direct = choices.filter(item => !item.group);
  const groups = classicBlockInsertGroups(choices,item => item.group,english);
  return <EditorUIBlockInsertSearch query={query} onQueryChange={setQuery} entries={direct}
    empty={!choices.length} english={english} onSelect={value=>execute(direct.find(item=>item.value===value))}>
    {!!direct.length && !!groups.length && <QuireMenuSeparator/>}
    {groups.map(group => <QuireMenuGroup key={group.id} label={group.label}>{group.items.map(item => item.picker ??
      <QuireMenuItem key={item.value} value={item.value} disabled={!!item.disabled} closeOnSelect={false}
        leading={item.icon && <QuireIcon name={item.icon}/>} onSelect={()=>execute(item)}>{item.label}</QuireMenuItem>
    )}</QuireMenuGroup>)}
  </EditorUIBlockInsertSearch>;
}
