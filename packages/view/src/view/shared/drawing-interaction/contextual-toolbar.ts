import { NodeSelection } from "@quirekit/pm";
import { intersectQuireRects } from "@quirekit/renderer";
import { createDrawingAnchorMovementPlacement } from "@quirekit/drawing-geometry";
import { readMountedDrawingModel } from "./model";
import { readDrawingPlacementReferences } from "./placement-references";
import { createDrawingCommandCard } from "./command";
import { readDrawingToolbarRenderer, observeDrawingToolbarRenderer } from "./command/renderer";
import type { CreateDrawingCommandCardOptions } from "./command/types";
import { resolveDrawingContextualCommandLocale } from "./command/copy";
import type { DrawingContextualMenuCommandId } from "./command/types";
import type { DrawingCustomColorCommandId } from "./command/types";
import type {
  CreateMountedDrawingContextualCommandsControllerOptions,
  MountedDrawingContextualCommandsController
} from "./types";

/**
 * Creates shared Canvas/SVG contextual command chrome for selected drawings.
 *
 * @param options - Exact selection, retained geometry, and command callbacks.
 * @returns Controller that mounts and reprojects one transient command card.
 */
export function createMountedDrawingContextualCommandsController(
  options: CreateMountedDrawingContextualCommandsControllerOptions
): MountedDrawingContextualCommandsController {
  let card: ReturnType<typeof createDrawingCommandCard> | null = null;
  let openMenuCommand: DrawingContextualMenuCommandId | null = null;
  let openCustomColorCommand: DrawingCustomColorCommandId | null = null;
  let destroyed = false;
  let identity: string | null = null;
  let renderer = readDrawingToolbarRenderer(options.editor);

  /**
   * Removes the current transient command surface.
   *
   * @param preserveOpenMenu - Whether a canonical refresh will restore its menu.
   */
  const remove = (preserveOpenMenu = false): void => {
    card?.destroy();
    card = null;
    identity = null;
    if (!preserveOpenMenu) {
      openMenuCommand = null;
      openCustomColorCommand = null;
    }
  };

  /** @param selected - Current drawing and its visible page-space bounds. */
  const mount = (selected: NonNullable<ReturnType<typeof resolveSelectedDrawing>>): void => {
    const { attrs, rect, toolbarLeft, anchorPosition, placement } = selected;
    const hasTextStory = attrs.storyId !== null;
    const nextRenderer = readDrawingToolbarRenderer(options.editor);
    const locale = resolveDrawingContextualCommandLocale(options.overlayHost);
    const nextIdentity = JSON.stringify([
      attrs.objectId, attrs.drawing.drawingId, hasTextStory, locale
    ]);
    const next: CreateDrawingCommandCardOptions = {
      toolbarRenderer: nextRenderer,
      disabled: !options.editor.isEditable,
      rect, toolbarLeft,
      hasTextStory,
      attrs,
      locale,
      placement,
      onAttrsChange: (patch) => {
        // A movement policy alone would contradict the references; rebase them in place.
        const rebased = patch.anchorMovement === undefined || patch.verticalPosition !== undefined ? patch
          : placement && createDrawingAnchorMovementPlacement(attrs, patch.anchorMovement, placement.origin, placement.references);
        return rebased !== undefined && options.onAttrsChange(rebased, anchorPosition);
      },
      onEnterText: options.onEnterText,
      onDelete: () => options.onDelete(anchorPosition),
      onOpenMenuChange: (command) => {
        openMenuCommand = command;
        if (command === null || command !== openCustomColorCommand) {
          openCustomColorCommand = null;
        }
      },
      openCustomColorCommand,
      onCustomColorOpenChange: (command) => {
        openCustomColorCommand = command;
      }
    };
    // Keep the product's color editor and focused input alive through appearance commits.
    if (card && nextRenderer && renderer === nextRenderer && identity === nextIdentity) {
      card.update(next);
    } else {
      remove(true);
      card = createDrawingCommandCard(options.overlayHost.ownerDocument, next);
      options.overlayHost.append(card.element);
    }
    renderer = nextRenderer;
    identity = nextIdentity;
    if (openMenuCommand !== null) {
      card.openMenu(openMenuCommand);
    }
  };

  /** @returns Whether a proven selected drawing owns contextual chrome. */
  const refresh = (): boolean => {
    if (destroyed) return false;
    const selected = resolveSelectedDrawing(options);
    if (selected === undefined || options.isSuppressed?.()) {
      remove();
      return false;
    }
    mount(selected);
    return true;
  };
  const releaseRenderer = observeDrawingToolbarRenderer(options.editor, refresh);
  return {
    refresh,
    destroy(): void {
      if (destroyed) {
        return;
      }
      destroyed = true;
      releaseRenderer();
      remove();
    }
  };
}

/**
 * Resolves exact selection and clips toolbar placement to the owning page.
 *
 * @param options - Current editor and retained snapshot authorities.
 * @returns Exact contribution facts, or undefined without proven ownership.
 */
function resolveSelectedDrawing(
  options: CreateMountedDrawingContextualCommandsControllerOptions
) {
  const selection = options.editor.state.pm.selection;
  const snapshot = options.getInteractionSnapshot();
  if (
    options.status !== "primary"
    || snapshot === undefined
    || snapshot.state.pm.doc !== options.editor.state.pm.doc
    || !(selection instanceof NodeSelection)
  ) {
    return undefined;
  }
  const contribution = snapshot.layerContributions?.find((candidate) =>
    candidate.activation?.kind === "selected-owner"
    && candidate.range.from === selection.from && candidate.range.to === selection.to
  );
  const anchorPosition = contribution?.owner.source.range?.from;
  if (contribution === undefined || anchorPosition === undefined) return undefined;
  const anchor = options.editor.state.pm.doc.nodeAt(anchorPosition);
  const attrs = anchor === null
    ? undefined
    : readMountedDrawingModel(options.editor).readAnchor(anchor.attrs);
  if (!attrs || attrs.drawing.kind === "picture" || attrs.drawing.kind === "embedded") return undefined;

  // Use the placement page that also clips paint and pointer targets.
  const references = readDrawingPlacementReferences(snapshot, contribution.owner);
  const page = references?.page;
  const rect = page === undefined ? contribution.rect : intersectQuireRects(contribution.rect, page);
  return rect === null ? undefined : { attrs, rect, anchorPosition, toolbarLeft: Math.min(rect.x, references?.column?.x ?? rect.x),
    placement: references && { origin: contribution.rect, references } };
}
