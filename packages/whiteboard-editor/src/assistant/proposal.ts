import { withRecords } from "../board/workshop/records";
import type { Scene } from "../board/model/types";
import { getQuireAi } from "@quirekit/ai-runtime";
import { createEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { Whiteboard } from "@quirekit/extension-whiteboard";
import { createWhiteboardDocument, readWhiteboardDocument, type WhiteboardPage, type WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { renderPicture } from "./picture";
import type { WhiteboardProposal, WhiteboardSelection } from "./types";

/** @param page - Snapshot from the owning editor.
 * @returns Artwork only. Discussion and voter identities are outside assistant context.
 */
function artwork(page: WhiteboardPage): WhiteboardPage {
  return {...page,scene:withRecords(page.scene as Scene,{})};
}

/** @param page - Isolated workspace snapshot. @returns The single canonical block used on open and refresh. */
function pageDocument(page: WhiteboardPage) {
  const board = { ...createWhiteboardDocument(page.id, page.title), scene: page.scene };
  return { type: "doc", content: [{ type: "whiteboard", attrs: { board } }] };
}

/**
 * @param page - Detached, single-page source. No sibling pages or preview bytes are in the model view.
 * @param renderScene - Product renderer for the same canonical diagram edits used inside documents.
 * @param changed - Review notification. The live workspace never belongs to this editor.
 * @param selection - Current native selection within the private page.
 * @returns Disposable editor and SDK factory for the existing central document assistant.
 */
export function createProposal(
  page: WhiteboardPage,
  renderScene: WhiteboardSceneRenderer,
  changed: (proposal?: WhiteboardProposal) => void,
  selection?: WhiteboardSelection
) {
  page = artwork(page);
  let writing = "";
  let pending: (() => WhiteboardPage) | undefined;
  let reviewing = false;
  const requests = new Set<string>();
  const editor = createEditor({
    extensions: [StarterKit, Whiteboard.configure({ renderScene })],
    content: pageDocument(page),
    onUpdate: ({ editor }) => {
      const boards =
        editor
          .getJSON()
          .content?.filter(node => node.type === "whiteboard")
          .map(node => readWhiteboardDocument(node.attrs!.board)) ?? [];
      // Existing-board edits retain object identities. A separate inserted drawing must not erase nonempty artwork.
      const edited = boards.find(board => board.id === page.id && JSON.stringify(board.scene) !== JSON.stringify(page.scene));
      const candidate = edited ?? boards.reverse().find(board => board.id !== page.id);
      reviewing = !!candidate?.preview?.dataUrl;
      if (!candidate?.preview?.dataUrl) {
        changed();
        return;
      }
      changed({
        operationId: writing,
        scene: candidate.scene,
        preview: candidate.preview.dataUrl,
        title: candidate.title,
        newPage: candidate.id !== page.id && page.scene.elements.some(item => !item.isDeleted)
      });
    }
  });
  // Keep each turn isolated, coalescing live edits by reference until the last reader releases its snapshot.
  function sync(): void {
    if (!pending || editor.isDestroyed || requests.size || reviewing) return;
    page = artwork(pending());
    pending = undefined;
    // Refreshing the user's source must not create an assistant proposal or an undo step.
    editor.commands.replaceDocument(pageDocument(page), { emitUpdate: false, errorOnInvalidContent: true });
  }
  const documentId = uuid();
  return {
    /** @param read - Latest committed source, detached only when the assistant can resume. */
    refresh(read: () => WhiteboardPage): void {
      pending = read;
      sync();
    },
    // Direct writes here affect only the private proposal. The page owner separately approves the entire drawing.
    createDocument: () => {
      const sdk = getQuireAi(editor).createDocumentSdk({
        itemSelection: selection
          ? {
              read: () => {
                // A proposal can insert a sibling drawing. Resolve the original page again before projecting its IDs.
                let pos = -1;
                editor.state.doc.forEach((node, offset) => {
                  if (node.type.name === "whiteboard" && node.attrs.board?.id === page.id) pos = offset;
                });
                return { pos, ids: selection.read() };
              },
              subscribe: selection.subscribe,
              picture: (ids, signal) => {
                // Inserting a sibling board must not resolve a selection against coincidentally reused IDs.
                const original = editor.state.doc.content.content.find(node =>
                  node.type.name === "whiteboard" && node.attrs.board?.id === page.id);
                if (!original) throw new Error("Selection no longer belongs to this page");
                return renderPicture(renderScene, original.attrs.board.scene, signal, ids);
              },
              name: kind => selection.name?.(kind)
            }
          : undefined,
        documentId,
        authorizeWrite: () => ({ allowed: true, mode: "direct" }),
        layout: {
          pages: doc => {
            const pages: { from: number; to: number; used: null }[] = [];
            doc.forEach((node, from) => {
              if (node.type.name !== "whiteboard") return;
              const previous = pages.at(-1);
              if (previous) previous.to = from;
              pages.push({ from: previous ? from : 0, to: doc.content.size, used: null });
            });
            return pages;
          },
          picturePage: (index, signal) => {
            const target = editor.state.doc.content.content.filter(node => node.type.name === "whiteboard")[index];
            if (!target) throw new Error("Page no longer exists");
            return renderPicture(renderScene, target.attrs.board.scene, signal);
          }
        }
      });
      // The mounted core tools own the complete editing contract, including the enabled diagram commands.
      return {
        ...sdk,
        /** @param request - Tool invocation recorded in the conversation. @param options - Cancellation and streaming.
         * @returns The unmodified SDK result. The editor publishes synchronous document changes during an edit. */
        async invoke(request: Parameters<typeof sdk.invoke>[0], options?: Parameters<typeof sdk.invoke>[1]) {
          if (request.toolName !== "document_edit") return sdk.invoke(request, options);
          writing = request.operationId;
          try {
            return await sdk.invoke(request, options);
          } finally {
            if (writing === request.operationId) writing = "";
          }
        },
        /** @param options - Normal SDK selection policy. @returns A read pinned to the current page. */
        captureRequest(options?: Parameters<typeof sdk.captureRequest>[0]) {
          const request = sdk.captureRequest(options);
          requests.add(request.id);
          return request;
        },
        /** @param id - Completed or cancelled request. */
        releaseRequest(id: string) {
          sdk.releaseRequest(id);
          requests.delete(id);
          sync();
        },
        instructions: () =>
          sdk
            .tools()
            .map(tool => tool.description)
            .join("\n")
      };
    },
    destroy: () => editor.destroy()
  };
}
