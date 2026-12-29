import type { OFDDocumentSnapshot, OFDPageBlockChildSnapshot } from "../document/state";
import type { OFDValidationIssue } from "../document/types";
import type { OFDAction } from "./types";
import { validateActionList, validateAction } from "./actions";

/**
 * Validates every action target in a frozen document graph.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param issues - Mutable validation issue sink.
 */
export function validateOFDActions(
  snapshot: OFDDocumentSnapshot,
  issues: OFDValidationIssue[]
): void {
  validateDocumentOpenActions(snapshot, issues);

  for (const page of snapshot.pages) {
    validateActionList(snapshot, page.actions, issues, `Page ${page.pageIndex}`);
    validateChildren(
      snapshot,
      page.layers.flatMap(layer => layer.objects),
      issues
    );
    for (const annotation of page.annotations) {
      validateChildren(snapshot, annotation.appearance.children, issues);
    }
  }
  for (const template of snapshot.templates) {
    validateChildren(
      snapshot,
      template.layers.flatMap(layer => layer.objects),
      issues
    );
  }
  for (const outline of snapshot.outlines) {
    validateOutline(snapshot, outline, issues);
  }
}

/**
 * Validates the restricted action subset owned by `Document/Actions`.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param issues - Mutable validation issue sink.
 */
function validateDocumentOpenActions(
  snapshot: OFDDocumentSnapshot,
  issues: OFDValidationIssue[]
): void {
  for (const action of snapshot.documentOpenActions) {
    if (action.type !== "goto" && action.type !== "goto-bookmark" && action.type !== "sound" && action.type !== "movie") {
      issues.push({
        code: "invalid-action",
        message: "Document-open actions support only internal navigation and local media."
      });
      continue;
    }
    validateAction(snapshot, action, issues, "Document-open");
  }
}

/**
 * Validates actions recursively attached to one outline tree.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param outline - Current outline node.
 * @param issues - Mutable validation issue sink.
 */
function validateOutline(
  snapshot: OFDDocumentSnapshot,
  outline: {
    readonly actions?: readonly OFDAction[];
    readonly children?: readonly OFDOutlineLike[];
  },
  issues: OFDValidationIssue[]
): void {
  validateActionList(snapshot, outline.actions ?? [], issues, "Outline");
  for (const child of outline.children ?? []) {
    validateOutline(snapshot, child, issues);
  }
}

/** One recursive outline shape used without coupling validation to public options. */
interface OFDOutlineLike {
  /** Optional actions attached to this outline node. */
  readonly actions?: readonly OFDAction[];
  /** Optional nested outline nodes. */
  readonly children?: readonly OFDOutlineLike[];
}

/**
 * Validates actions carried by recursively nested graphics.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param children - Ordered graphic and page-block children.
 * @param issues - Mutable validation issue sink.
 */
function validateChildren(
  snapshot: OFDDocumentSnapshot,
  children: readonly OFDPageBlockChildSnapshot[],
  issues: OFDValidationIssue[]
): void {
  for (const child of children) {
    if (child.type === "page-block") {
      validateChildren(snapshot, child.children, issues);
      continue;
    }
    validateActionList(snapshot, child.options.actions ?? [], issues, "Graphic");
  }
}
