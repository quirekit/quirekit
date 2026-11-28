import type {
  QuireDisplayCommand,
  QuireImageCommand,
  QuireImageUnavailableReason
} from "@quirekit/renderer";
import {
  createQuireUnavailableImageCommands,
  createQuireImageTransformMatrix,
  resolveQuireImagePaintBounds,
  resolveQuireImageTransformCorners
} from "@quirekit/renderer";
import type { QuireMountedImageResourceState, QuireUnavailableImageCopy } from "./types";

/**
 * Creates one deterministic placeholder for an image that is not painted yet.
 * Unresolved images count as missing and failed decodes as unreadable.
 *
 * @param command - Portable image command.
 * @param status - Current mounted resource state.
 * @param copy - Localized captions of the unavailable-image placeholder.
 * @returns Renderer-neutral placeholder command.
 */
export function createQuireMountedImagePlaceholder(
  command: QuireImageCommand,
  status: QuireMountedImageResourceState["status"],
  copy?: QuireUnavailableImageCopy
): QuireDisplayCommand {
  if (status === "unresolved" || status === "failed") {
    return createQuireUnavailableImagePlaceholder(command, status === "failed" ? "unreadable" : "missing", copy);
  }
  return createFlatPlaceholder(command, status === "loading" ? "#eef2ff" : "#f4f5f7");
}

/**
 * Paints the shared unavailable-image placeholder, captioned with the reason.
 * Rotated or flipped images keep a flat neutral shape, since the placeholder is axis-aligned.
 *
 * @param command - Image command whose content cannot be displayed.
 * @param reason - Why it cannot be displayed.
 * @param copy - Localized captions; without them the placeholder has no caption.
 * @returns One command replacing the image command.
 */
export function createQuireUnavailableImagePlaceholder(
  command: QuireImageCommand,
  reason: QuireImageUnavailableReason,
  copy?: QuireUnavailableImageCopy
): QuireDisplayCommand {
  if (createQuireImageTransformMatrix(command.rect, command.transform) !== null) return createFlatPlaceholder(command, "#f4f5f7");
  // One clip command keeps the card, icon and caption a single replacement for the image command.
  return {
    id: `${command.id}:placeholder`,
    kind: "clip",
    rect: command.rect,
    commands: createQuireUnavailableImageCommands({
      id: `${command.id}:placeholder`,
      rect: command.rect,
      label: copy?.[reason],
      ...(command.range === undefined ? {} : { range: command.range }),
      ...(command.layer === undefined ? {} : { layer: command.layer })
    }),
    ...(command.range === undefined ? {} : { range: command.range }),
    ...(command.layer === undefined ? {} : { layer: command.layer }),
    ...(command.opacity === undefined ? {} : { opacity: command.opacity })
  };
}

/**
 * @param command - Image command, possibly rotated or flipped.
 * @param fillStyle - Neutral or loading fill.
 * @returns A filled shape covering the image's painted area.
 */
function createFlatPlaceholder(command: QuireImageCommand, fillStyle: string): QuireDisplayCommand {
  const shared = {
    ...(command.range === undefined ? {} : { range: command.range }),
    ...(command.layer === undefined ? {} : { layer: command.layer }),
    ...(command.opacity === undefined ? {} : { opacity: command.opacity })
  };
  if (createQuireImageTransformMatrix(command.rect, command.transform) === null) {
    return { id: `${command.id}:placeholder`, kind: "fill-rect", rect: command.rect, fillStyle, ...shared };
  }
  const corners = resolveQuireImageTransformCorners(command.rect, command.transform);
  return {
    id: `${command.id}:placeholder`,
    kind: "path",
    rect: resolveQuireImagePaintBounds(command),
    segments: [
      { kind: "move-to", point: corners[0] },
      { kind: "line-to", point: corners[1] },
      { kind: "line-to", point: corners[2] },
      { kind: "line-to", point: corners[3] },
      { kind: "close-path" }
    ],
    fillStyle,
    ...shared
  };
}
