import { mindMapMarkerGroups } from "@quirekit/mind-map";
import { mindMapMarkerSvg } from "./icons";

/** Vendor icon group drawing every QuireKit marker. */
export const SIMPLE_MARKER_GROUP = "qkmark";

// The vendor splits icon names at `_`, which some XMind identities contain; `.` never occurs in them.
/** @param id - XMind marker identity. @returns Vendor icon name. */
export function toSimpleMarkerIcon(id: string): string {
  return `${SIMPLE_MARKER_GROUP}_${id.replaceAll("_", ".")}`;
}

/** @param icon - Vendor icon name. @returns XMind marker identity, or undefined when the icon is not a QuireKit marker. */
export function fromSimpleMarkerIcon(icon: unknown): string | undefined {
  if (typeof icon !== "string" || !icon.startsWith(`${SIMPLE_MARKER_GROUP}_`)) return undefined;
  return icon.slice(SIMPLE_MARKER_GROUP.length + 1).replaceAll(".", "_");
}

/** Custom vendor icon group holding every admitted marker. */
export const simpleMarkerIconGroup = Object.freeze({
  name: "marker", type: SIMPLE_MARKER_GROUP,
  list: mindMapMarkerGroups.flatMap(group => group.admitted).map(id => ({ name: id.replaceAll("_", "."), icon: mindMapMarkerSvg(id)! })),
});
