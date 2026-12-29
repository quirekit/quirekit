import type { WhiteboardEditor } from "../board/types";
import { createWhiteboardSceneRenderer } from "../board/entry";
import type { WhiteboardProposal } from "./types";
import { whiteboardAssistantModule } from "./startup";

const proposalModule = whiteboardAssistantModule("proposal", () => import("./proposal"), import.meta.url);

/** Warm up code on explicit interest only. No editor, provider, document or conversation is opened. */
export function prepareWhiteboardAssistant(): void {
  proposalModule.prepare();
}

/**
 * @param runtime - Target workspace.
 * @param owner - Browser document used for graphics.
 * @param changed - Current artwork for the review surface.
 * @returns One conversation following the active page between requests.
 */
export async function createWhiteboardAssistant(runtime: WhiteboardEditor, owner: Document, changed: (value?: WhiteboardProposal) => void) {
  const { createProposal } = await proposalModule.open();
  let page = runtime.getPage();
  let current: WhiteboardProposal | undefined,
    closed = false;
  const proposal = createProposal(
    page,
    createWhiteboardSceneRenderer(owner),
    candidate => {
      if (!closed) {
        current = candidate;
        changed(candidate);
      }
    },
    {
      read: () => runtime.getSelectedIds?.(page.id) ?? [],
      subscribe: listener => runtime.onSelectionChange?.(listener) ?? (() => {}),
      name: kind => runtime.objectName?.(kind)
    }
  );
  const stop = runtime.onPageChange?.(read => {
    // A pending review always belongs to its original page and must fail the stale-write check if edited.
    if (!closed && !current) proposal.refresh(() => (page = read()));
  });
  return {
    get title() {
      return page.title;
    },
    createDocument: proposal.createDocument,
    maxModelTurns: 12,
    /** @param locale - Live conversation language. @returns A page-specific greeting instead of document writing shortcuts. */
    startPage: (locale: "zh-CN" | "en") => ({ title: locale === "en" ? "What would you like to draw?" : "这一页想画什么？", tasks: [] }),
    /** @param candidate - Preview the user actually approved. @returns False on stale source or stale preview. */
    apply(candidate: WhiteboardProposal): boolean {
      return !closed && candidate === current && runtime.applyPage(page, candidate.scene, candidate.newPage ? candidate.title : undefined);
    },
    /** Release the temporary document and invalidate every outstanding preview. */
    destroy(): void {
      closed = true;
      stop?.();
      proposal.destroy();
    }
  };
}
