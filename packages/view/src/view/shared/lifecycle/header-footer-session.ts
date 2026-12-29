import { createMountedHeaderFooterEditingController } from "../header-footer-editing";
import { readHeaderFooterToolbarRenderer } from "../header-footer-editing/toolbar";
import { createHeaderFooterBodySelectionMemory } from "../header-footer-editing/body-selection";
import {
  readMountedHeaderFooterDistanceTwips,
  setMountedHeaderFooterDistanceTwips
} from "../header-footer-editing/section-command";
import {
  listMountedStoryInstances,
  pickNearestMountedStoryInstance,
  resolveMountedStoryTextTarget
} from "../../../mounted-services/story-target";
import type { QuireInteractionSelectionTarget } from "@quirekit/view-engine";
import { doQuireRectsIntersect } from "@quirekit/renderer";
import { matchesHeaderFooterSession } from "../header-footer-editing/session-target";
import type { createMountedInputBinding } from "../input-binding";
import type { CreateMountedViewInteractionLifecycleOptions } from "./types";

/** Mount facts and interaction-state callbacks a header/footer session lifecycle needs. */
export interface MountedHeaderFooterSessionLifecycleOptions extends Pick<
  CreateMountedViewInteractionLifecycleOptions,
  "editor" | "root" | "overlayHost" | "getInteractionSnapshot" | "render"
> {
  /** @returns Input binding once created; undefined during setup. */
  readonly readInputBinding: () => ReturnType<typeof createMountedInputBinding> | undefined;
  /** Clears retained story routing and suspends story input. */
  readonly clearRouting: () => void;
  /** @returns Whether a text box inside the story owns input instead. */
  readonly isDrawingTextActive: () => boolean;
  /** Routes input to the story occurrence that now holds the selection. */
  readonly claimRouting: (target: QuireInteractionSelectionTarget) => void;
  /** Resumes keyboard input after the selection left the story. */
  readonly resumeInput: () => void;
}

/**
 * Creates header/footer editing ownership with its body return and toolbar focus policy.
 *
 * Explicit exits return the selection to the body position held before the session.
 * Focus moving to host UI (ribbon, dialogs, context menus, the session toolbar) keeps
 * the story active, so product commands act on the story selection.
 *
 * @param options - Mount facts and interaction-state callbacks.
 * @returns Editing controller plus the exits the input binding routes.
 */
export function createMountedHeaderFooterSessionLifecycle(options: MountedHeaderFooterSessionLifecycleOptions) {
  const bodySelection = createHeaderFooterBodySelectionMemory(options.editor);
  /** Document the session was last matched against. */
  let settledDoc: unknown;
  /** Returns the caret to the body; keyboard input resumes once the selection left the story. */
  const returnToBody = (): void => {
    if (bodySelection.restore()) options.resumeInput();
  };
  /** Ends routing and returns the caret to the body. */
  const leaveStory = (): void => {
    options.clearRouting();
    returnToBody();
  };
  /** Leaves the story and releases editor input focus. */
  const leaveAndBlur = (): void => {
    leaveStory();
    options.readInputBinding()?.resetTransientState();
    options.readInputBinding()?.blur();
    options.render("selection");
  };

  const controller = createMountedHeaderFooterEditingController({
    root: options.root,
    overlayHost: options.overlayHost,
    readPages: () => options.getInteractionSnapshot()?.pages ?? [],
    resolveUnscopedTarget: (target) => {
      // Story descendants laid out as sub-layouts (table cells) keep the
      // occurrence's visual id as a prefix of their own.
      const snapshot = options.getInteractionSnapshot();
      const from = target.source?.range?.from;
      const visualId = target.region?.visualInstanceId;
      if (snapshot === undefined || from === undefined || visualId === undefined) return null;
      const instance = listMountedStoryInstances(snapshot, from).find(({ region }) =>
        (region.kind === "header" || region.kind === "footer")
        && region.visualInstanceId !== undefined && visualId.startsWith(`${region.visualInstanceId}:`));
      const region = instance?.region;
      if (region?.visualInstanceId === undefined || (region.kind !== "header" && region.kind !== "footer")) return null;
      return { sourceId: instance!.sourceId, region: region.kind, visualInstanceId: region.visualInstanceId,
        ...(region.commandOwner === undefined ? {} : { commandOwner: region.commandOwner }) };
    },
    readToolbarRenderer: () => readHeaderFooterToolbarRenderer(options.editor),
    readDistanceTwips: (session) => readMountedHeaderFooterDistanceTwips(options.editor, session),
    onDistanceChange: (session, distanceTwips) =>
      setMountedHeaderFooterDistanceTwips(options.editor, session, distanceTwips),
    onChange: (session) => {
      if (session !== null) bodySelection.remember();
      settledDoc = options.editor.state.pm.doc;
      // Editing ownership changes persistent story presentation, so this must
      // bypass the selection-only retained-content reuse path.
      options.render("mode-change");
    },
    onReturnFocus: () => options.readInputBinding()?.focus(),
    onChromeExit: leaveAndBlur
  });

  /** Ends story ownership after the editor input lost focus for good. */
  const exitAfterOwnershipLost = (): void => {
    if (!controller.exit()) return;
    leaveStory();
    options.render("selection");
  };

  /**
   * Keeps the session on the story its page shows after a document change: a section can
   * switch stories, or stop showing the one being edited, without any pointer gesture.
   */
  const follow = (): void => {
    const session = controller.getSession();
    const snapshot = options.getInteractionSnapshot();
    const { doc, selection } = options.editor.state.pm;
    if (session === null || snapshot === undefined || doc === settledDoc || snapshot.state.pm.doc !== doc
      || options.isDrawingTextActive()) return;
    const page = snapshot.pages?.find(({ pageIndex }) => session.visualInstanceId.startsWith(`page:${pageIndex}:`));
    const shown = listMountedStoryInstances(snapshot, selection.head).filter(({ region }) => region.kind === session.region);
    const instance = shown.find(({ region }) => region.visualInstanceId?.startsWith(`page:${page?.pageIndex}:`))
      ?? pickNearestMountedStoryInstance(shown.filter(({ region }) =>
        region.commandOwner?.position === session.commandOwner?.position), snapshot.viewportRect);
    if (instance === undefined) {
      // Bands are laid out only near the viewport, so a page out of sight proves nothing yet.
      if (page !== undefined && !doQuireRectsIntersect(page.pageRect, snapshot.viewportRect)) return;
      // A selection already back in a section, as undo can leave it, stays there.
      const inBody = selection.$head.node(1)?.type.name === session.commandOwner?.nodeType;
      if (inBody) bodySelection.forget();
      exitAfterOwnershipLost();
      if (inBody) options.resumeInput();
      return;
    }
    settledDoc = doc;
    const { region, sourceId } = instance;
    if (region.visualInstanceId === session.visualInstanceId && matchesHeaderFooterSession(session,
      { ...session, sourceId, commandOwner: region.commandOwner })) return;
    const story = resolveMountedStoryTextTarget(snapshot, selection.head, instance);
    if (story === null) return;
    controller.follow(story.target);
    options.claimRouting(story.target);
    options.render("selection");
  };

  return {
    controller,
    /** Reprojects the chrome for a committed layout, then follows the story once the commit finished. */
    refresh(): void {
      if (controller.refreshChrome() && options.editor.state.pm.doc !== settledDoc) queueMicrotask(follow);
    },
    /**
     * Reports a selection inside a header/footer story that no session owns, as
     * undo can leave it; typing there would edit the story outside its session.
     *
     * @returns Whether keyboard input must stay away from the selection.
     */
    selectionInUnownedStory(): boolean {
      const snapshot = options.getInteractionSnapshot();
      if (controller.getSession() !== null || snapshot === undefined) return false;
      return listMountedStoryInstances(snapshot, options.editor.state.pm.selection.head)
        .some(instance => instance.region.kind === "header" || instance.region.kind === "footer");
    },
    /** @returns Whether Escape ended the session and returned to the body. */
    handleEscape(): boolean {
      if (!controller.handleEscape()) return false;
      leaveStory();
      options.render("selection");
      return true;
    },
    /**
     * Ends the session only when another mounted view claimed input ownership.
     *
     * A browser blur (event present) leaves the story active: host UI such as the
     * ribbon, dialogs and menus keeps acting on the story selection until an
     * explicit exit.
     *
     * @param event - Blur event, or undefined when another view claimed ownership.
     */
    handleOwnershipLost(event: FocusEvent | undefined): void {
      if (event === undefined) exitAfterOwnershipLost();
    },
    /** @returns Whether an active session was exited and focus left the editor input. */
    exit(): boolean {
      if (!controller.exit()) return false;
      leaveAndBlur();
      return true;
    },
    /** @param placesCaret - Whether the pointer gesture that ended the session placed the body caret itself. */
    settleAfterPointerExit(placesCaret: boolean): void {
      if (placesCaret) bodySelection.forget();
      else returnToBody();
    },
    /** Releases the editing controller. */
    destroy(): void {
      controller.destroy();
    }
  };
}
