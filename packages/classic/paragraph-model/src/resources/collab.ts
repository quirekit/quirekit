import type { CollabRule } from "@quirekit/collab-contract";
import { checkWordResources, describe } from "./check";
import { registryOf } from "./place";
import type { WordResource, WordResourceTable } from "./types";

/**
 * Collaboration rules of all resources: a change may not leave a node without the content it names or two nodes with one
 * identity, and the server removes what lost its last use as an editor does.
 * @param table - Declared resources.
 * @returns Rules for `addCollabRules()`.
 */
export function createWordResourceCollabRules(table: WordResourceTable): readonly CollabRule[] {
  const removed = table.resources.filter(resource => resource.removed);
  return [
    { kind: "version", version: "1" },
    { kind: "server-plugin", key: "wordResources", role: "normalize", scope: { attrs: removed.flatMap(attributesOf) } },
    ...table.resources.filter(isChecked).map((resource): CollabRule => ({
      kind: "diagnostics", reasons: [resource.name], collect: doc => checkWordResources(doc, table, other => other === resource).map(describe),
      scope: { attrs: attributesOf(resource), nodes: ["wordStory"], root: rootsOf(resource) }
    }))
  ];
}

/** @param resource - Declared resource. @returns Whether anything about it can be wrong. */
function isChecked(resource: WordResource): boolean {
  return resource.required === true || resource.usedBy.some(use => use.single);
}

/** @param resource - Declared resource. @returns Node attributes that name it. */
function attributesOf(resource: WordResource): readonly string[] {
  return resource.usedBy.map(use => use.at[0]!);
}

/** @param resource - Declared resource. @returns Document attributes that hold it. */
function rootsOf(resource: WordResource): readonly string[] {
  const place = registryOf(resource);
  return place === undefined ? [] : [place.attribute];
}
