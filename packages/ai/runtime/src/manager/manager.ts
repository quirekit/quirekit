import { createQuireAiTransformTool } from "./transform/tool";
import type { QuireAiTransformRun } from "./transform/types";
import { createQuireAiEditOperation } from "./edit/schema";
import type { QuireEditor } from "@quirekit/core";
import { createQuireDocumentSdk, type QuireDocumentCaptureOptions, type QuireDocumentInvocation, type QuireDocumentInvocationOptions } from "../document-sdk";
import { captureItems, itemReference } from "./view/items/selection";
import { createSelectionReferenceSource } from "../selection/reference";
import { readStructuredSelectionExcerpt } from "../selection/structured";
import { createQuireAiBlockIdentity } from "./identity";
import { describeQuireAiRequest } from "./context";
import { createQuireAiEditTool } from "./edit/tool";
import { createQuireAiPreviewChannel } from "./previews";
import { createQuireAiSkillTool } from "../skills/tool";
import { registerQuireAiHostPorts } from "./edit/prepare";
import { createQuireAiHelpTool } from "./help-tool";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { createPageLookTool } from "../interaction/page-look";
import { createQuireAiReadTool } from "./read-tool";
import { describeQuireAiDocument } from "./view/render";
import { describeQuireAiChanges } from "./view/changes";
import { describeQuireAiBlockReferences } from "./view/references";
import { createQuireAiCommandActions } from "./edit/command-actions";
import { compileQuireAiRegistry } from "./registry";
import type { CapturedRequestContext, QuireAiManager, QuireAiRegistry } from "./types";

const managers = new WeakMap<QuireEditor, QuireAiManager>();

/**
 * Returns the AI manager of an editor, creating it on first use.
 *
 * The manager is released when the editor is destroyed.
 *
 * @param editor - Editor instance.
 * @returns Per-editor AI manager.
 */
export function getQuireAi(editor: QuireEditor): QuireAiManager {
  const existing = managers.get(editor);
  if (existing !== undefined) return existing;
  let registry: QuireAiRegistry | undefined;
  const identity = createQuireAiBlockIdentity(editor);
  const channel = createQuireAiPreviewChannel(editor);
  const manager: QuireAiManager = {
    editor,
    get registry() {
      return registry ??= compileQuireAiRegistry(editor.extensionManager.extensions, createQuireAiCommandActions(editor));
    },
    identity,
    previews: channel.previews,
    createDocumentSdk(options) {
      const { tools, transform, skills, pictures, layout, itemSelection, ...rest } = options;
      const contexts = new Map<string, CapturedRequestContext>();
      const transformRuns = new Map<string, QuireAiTransformRun>();
      const sdk = createQuireDocumentSdk({
        describeDocument: doc => describeQuireAiDocument(doc, manager.registry),
        describeChanges: (source, candidate) => describeQuireAiChanges(source, candidate, manager.registry),
        presentReply: (text, language) => describeQuireAiBlockReferences(text, editor.state.doc, manager.registry, identity, language),
        ...rest,
        editor,
        tools: host => (registerQuireAiHostPorts(host, { pictures, layout }), [
          ...(layout?.picturePage ? [createPageLookTool(async (page, signal, ids) => {
            const doc = host.read(signal, editor => editor.state.doc);
            if (!layout.pages(doc)?.[page]) throw new QuireDocumentSdkError("invalid-input", "That page is unavailable. Use document_read to check pagination.");
            const png = ids?.length
              ? await itemSelection!.picture!(ids, signal)
              : await layout.picturePage!(page, signal);
            if (host.read(signal, editor => editor.state.doc) !== doc) throw new QuireDocumentSdkError("stale-target", "The page changed during this read.");
            return png;
          }, itemSelection?.picture ? id => contexts.get(id)?.items?.ids : undefined)] : []),
          createQuireAiReadTool(manager, host, layout, id=>contexts.get(id)?.items), createQuireAiEditTool(manager, host, channel),
          createQuireAiHelpTool(manager, createQuireAiEditOperation(manager.registry), pictures),
          // Without an enabled skill the tool would only cost tokens.
          ...(skills === undefined || skills.enabledEntries().length === 0 ? [] : [createQuireAiSkillTool(skills)]),
          ...(transform === undefined ? [] : [createQuireAiTransformTool(manager, host, createQuireAiEditOperation(manager.registry), transform, transformRuns)]),
          ...(tools?.(host) ?? [])
        ])
      });
      // A call that fails validation or settles without reaching its tool still owns a streamed preview.
      const unsubscribe = sdk.subscribe(event => {
        if (event.type === "operation" && event.operation.status !== "running") channel.clear(event.operation.id);
        if (event.type === "preview") {
          const id = event.preview.id;
          channel.attachReview(event.preview.operationId, {
            approve: () => sdk.decidePreview(id, "approved"),
            reject: () => sdk.decidePreview(id, "rejected")
          });
        }
      });
      // Context is captured with the request so it matches the selection the user acted on.
      return Object.freeze({
        ...sdk,
        selectionReference: itemSelection ? itemReference(manager,itemSelection) : createSelectionReferenceSource(() => editor.state.pm.selection, () => editor.state.doc,
          (_from, to) => readStructuredSelectionExcerpt(editor.state.pm.selection.$from, to), listener => {
            editor.on("transaction", listener);
            return () => editor.off("transaction", listener);
          }),
        captureRequest(capture?: QuireDocumentCaptureOptions) {
          const request = sdk.captureRequest();
          try {
            const items=itemSelection ? captureItems(manager,itemSelection) : undefined;
            contexts.set(request.id, { items,description: describeQuireAiRequest(editor, manager.registry, identity, capture,items),
              lifetime: new AbortController(), signals: new WeakMap() });
          } catch (error) { sdk.releaseRequest(request.id); throw error; }
          return request;
        },
        /** @param invocation - Partial tool input. @param controls - Optional cancellation supplied by the caller. */
        observeInput(invocation: QuireDocumentInvocation, controls?: QuireDocumentInvocationOptions): void {
          const context = invocation.requestId === undefined ? undefined : contexts.get(invocation.requestId);
          if (context === undefined) return sdk.observeInput(invocation, controls);
          // A released request must also cancel paced deltas, including those sent without a caller signal.
          const caller = controls?.signal;
          let signal = context.lifetime.signal;
          if (caller) {
            signal = context.signals.get(caller) ?? AbortSignal.any([caller, signal]);
            context.signals.set(caller, signal);
          }
          sdk.observeInput(invocation, { signal });
        },
        releaseRequest(requestId: string) {
          contexts.get(requestId)?.lifetime.abort();
          contexts.delete(requestId);
          sdk.releaseRequest(requestId);
        },
        describeRequest: (requestId: string) => contexts.get(requestId)?.description,
        destroy() {
          for (const context of contexts.values()) context.lifetime.abort();
          contexts.clear();
          unsubscribe();
          sdk.destroy();
        }
      });
    }
  };
  managers.set(editor, manager);
  editor.on("destroy", () => {
    identity.destroy();
    channel.destroy();
    managers.delete(editor);
  });
  return manager;
}
