import type {
  ClassicEditorContribution,
  ClassicEditorUiProfileOptions,
  ClassicEditorUiSurfaceProfile
} from "../../types";
import { assertClassicEditorUniqueId } from "./validation";

/**
 * Applies explicit surface allowlists after stable contribution ordering.
 *
 * @param contributions - Feature-filtered contributions.
 * @param ui - Optional surface profiles.
 * @returns Contributions with configured surfaces replaced in final order.
 */
export function applyClassicEditorUiProfile(
  contributions: readonly ClassicEditorContribution[],
  ui: ClassicEditorUiProfileOptions | undefined
): ClassicEditorContribution[] {
  const profiles: readonly {
    readonly kinds: readonly ClassicEditorContribution["kind"][];
    readonly profile: ClassicEditorUiSurfaceProfile | false | undefined;
  }[] = [
    {
      kinds: ["toolbar-action-control"],
      profile: ui?.toolbar
    },
    { kinds: ["context-menu-item"], profile: ui?.contextMenu },
    { kinds: ["selection-popup-item"], profile: ui?.selectionPopup }
  ];
  const profileKinds = new Set(profiles.flatMap(({ kinds }) => kinds));
  const result = contributions.filter((item) => !profileKinds.has(item.kind));

  for (const { kinds, profile } of profiles) {
    const surface = contributions.filter((item) => kinds.includes(item.kind));
    result.push(...projectClassicSurface(surface, profile, kinds[0]!));
  }
  return result;
}

/**
 * @param surface - Installed items in their default order.
 * @param profile - Optional consumer order. Missing contributions stay unavailable.
 * @param kind - Surface name for consistent invalid-id diagnostics.
 * @returns Selected items, or an empty surface if explicitly hidden.
 */
export function projectClassicSurface<T extends { readonly id: string }>(
  surface: readonly T[], profile: ClassicEditorUiSurfaceProfile | false | undefined, kind: string
): readonly T[] {
  if (profile === false) return [];
  if (!profile?.items) return surface;
  const byId = new Map(surface.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const result: T[] = [];
  for (const id of profile.items) {
    assertClassicEditorUniqueId(seen, id, `${kind} profile item`);
    const item = byId.get(id);
    if (item) result.push(item);
  }
  return result;
}
