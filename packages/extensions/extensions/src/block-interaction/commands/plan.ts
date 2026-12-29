import { Transform, ReplaceStep, Slice } from "@quirekit/pm";
import type { CommandProps, QuireEditor } from "@quirekit/core";
import { blockCatalogKey } from "../identity";
import { createBlockCatalog, resolveBlockRange, resolveBlockRef } from "../scope";
import type { BlockInteractionOptions, BlockMoveRequest, BlockRejection } from "../types";

/** A validated move, or why it is refused. */
export type BlockMovePlan = { readonly transform: Transform, readonly from: number, readonly to: number } | { readonly rejection: BlockRejection };

/**
 * Builds a detached strict move without touching the shared command transaction.
 * @param context - Canonical current command context.
 * @param options - Explicit feature policy.
 * @param request - Captured identities and destination.
 * @returns Validated steps and landed range, or why the move is refused.
 */
export function planBlockMove(context: Pick<CommandProps, "editor" | "state" | "tr">, options: BlockInteractionOptions, request: BlockMoveRequest): BlockMovePlan {
  if (!context.editor.isEditable) return { rejection: "read-only" };
  const stored = blockCatalogKey.getState(context.state);
  if (!stored || request.destination.expectedDocumentRevision !== stored.revision) return { rejection: "stale" };
  const catalog = stored.doc === context.tr.doc ? stored : createBlockCatalog(context.tr.doc, options, stored.rootId, stored.revision);
  const source = resolveBlockRange(catalog, request.source);
  const target = resolveBlockRef(catalog, request.destination.target);
  const first = source?.[0], last = source?.at(-1);
  if (!source || !first || !last || !target) return { rejection: "stale" };
  if (target.scopeId !== first.scopeId) return { rejection: "cross-scope" };
  const position = request.destination.side === "before" ? target.from : target.to;
  if (position >= first.from && position <= last.to) return { rejection: "self" };
  const rejection = options.admit({ editor: context.editor, doc: context.tr.doc, source, target, position });
  if (rejection) return { rejection };
  // Standard closed-slice steps preserve every mark, anchor and resource. A
  // detached transform proves schema validity before a chain can be mutated.
  const transform = new Transform(context.tr.doc);
  const slice = context.tr.doc.slice(first.from, last.to);
  const landed = position > last.to ? position - (last.to - first.from) : position;
  try {
    transform.step(new ReplaceStep(first.from, last.to, Slice.empty));
    transform.step(new ReplaceStep(landed, landed, slice));
  } catch { return { rejection: "schema" }; }
  return { transform, from: landed, to: landed + slice.size };
}

/**
 * @param editor - Editor with block interaction installed.
 * @param request - Captured identities and destination.
 * @returns Why the move would be refused now, or null when it would go ahead.
 */
export function explainBlockMove(editor: QuireEditor, request: BlockMoveRequest): BlockRejection | null {
  const extension = editor.extensionManager.extensions.find(item => item.name === "blockInteraction");
  if (!extension) return "unsupported";
  const state = editor.state.pm;
  const plan = planBlockMove({ editor, state, tr: state.tr } as Pick<CommandProps, "editor" | "state" | "tr">, extension.options as BlockInteractionOptions, request);
  return "rejection" in plan ? plan.rejection : null;
}
