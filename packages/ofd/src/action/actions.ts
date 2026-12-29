import type { OFDDocumentSnapshot } from "../document/state";
import type { OFDValidationIssue } from "../document/types";
import type { OFDAction } from "./types";
import { hasOFDDestinationArea, isValidOFDestinationType } from "../validation/navigation";
import { hasValidOFDPathCoordinates } from "../validation/path";

/**
 * Validates one ordered action sequence against document-owned targets.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param actions - Actions to validate in execution order.
 * @param issues - Mutable validation issue sink.
 * @param owner - Human-readable action owner for diagnostics.
 */
export function validateActionList(
  snapshot: OFDDocumentSnapshot,
  actions: readonly OFDAction[],
  issues: OFDValidationIssue[],
  owner: string
): void {
  for (const action of actions) {
    validateAction(snapshot, action, issues, owner);
  }
}

/**
 * Validates a typed target and reports ownership or value failures.
 *
 * @param snapshot - Frozen standalone document snapshot.
 * @param action - One action target.
 * @param issues - Mutable validation issue sink.
 * @param owner - Human-readable action owner for diagnostics.
 */
export function validateAction(
  snapshot: OFDDocumentSnapshot,
  action: OFDAction,
  issues: OFDValidationIssue[],
  owner: string
): void {
  const region = action.region;
  if (region && (!region.length || region.some(area => area.start.length !== 2 ||
    !area.start.every(Number.isFinite) || !area.commands.length ||
    area.commands.some(command => !hasValidOFDPathCoordinates(command) ||
      (command.type === "arc" && !Number.isFinite(2 * Math.max(command.radiusX, command.radiusY))))))) {
    issues.push({ code: "invalid-action", message: `${owner} action has an invalid region.` });
  }

  if (action.type === "goto") {
    const owned =
      action.destination.page.documentIdentity === snapshot.documentIdentity &&
      snapshot.pages.some(page => page.pageIdentity === action.destination.page.pageIdentity);
    const zoom = action.destination.zoom;
    const coordinates = [
      action.destination.left,
      action.destination.right,
      action.destination.top,
      action.destination.bottom
    ];
    const invalidCoordinates = coordinates.some(
      value => value !== undefined && !Number.isFinite(value)
    );

    if (
      !owned ||
      invalidCoordinates ||
      !isValidOFDestinationType(action.destination.type) ||
      !hasOFDDestinationArea(action.destination) ||
      (zoom !== undefined && (!Number.isFinite(zoom) || zoom < 0.1 || zoom > 64))
    ) {
      issues.push({
        code: owned ? "invalid-destination" : "foreign-page",
        message: owned
          ? `${owner} action has an invalid destination.`
          : `${owner} action points to a foreign page.`
      });
    }
    return;
  }
  if (action.type === "goto-bookmark") {
    if (
      action.bookmark.trim().length === 0 ||
      !snapshot.bookmarks.some(bookmark => bookmark.name === action.bookmark)
    ) {
      issues.push({
        code: "invalid-action",
        message: `${owner} action references an unknown bookmark.`
      });
    }
    return;
  }
  if (action.type === "uri") {
    if (action.uri.trim().length === 0) {
      issues.push({ code: "invalid-action", message: `${owner} action requires a URI.` });
    }
    return;
  }
  if (action.type === "sound" || action.type === "movie") {
    if (!snapshot.media.includes(action.media) || action.media.documentIdentity !== snapshot.documentIdentity) {
      issues.push({ code: "foreign-resource", message: `${owner} action references a foreign media resource.` });
      return;
    }
    const invalid = action.type === "sound"
      ? action.media.type !== "Audio" || (action.volume !== undefined && (!Number.isInteger(action.volume) || action.volume < 0 || action.volume > 100))
        || (action.repeat !== undefined && typeof action.repeat !== "boolean")
        || (action.synchronous !== undefined && typeof action.synchronous !== "boolean")
      : action.media.type !== "Video" || (action.operator !== undefined && !["Play", "Pause", "Resume", "Stop"].includes(action.operator));
    if (invalid) issues.push({ code: "invalid-action", message: `${owner} action has an invalid ${action.type} resource or playback option.` });
    return;
  }
  if (action.type !== "goto-attachment") {
    issues.push({
      code: "invalid-action",
      message: `${owner} action has an unsupported type.`
    });
    return;
  }

  const owned =
    action.attachment.documentIdentity === snapshot.documentIdentity &&
    snapshot.attachments.includes(action.attachment);

  if (!owned) {
    issues.push({
      code: "foreign-resource",
      message: `${owner} action references a foreign attachment.`
    });
  }
}
