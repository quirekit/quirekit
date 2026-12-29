import { quireIconRegistry } from "@quirekit/ui";

/** @param icon - Stable control icon. @returns A packaged icon, or a drawing tool with no matching shared glyph. */
export function glyph(icon: string): string | undefined {
  const svg =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  if(icon==="boardLasso")return svg+'<ellipse cx="12" cy="10" rx="9.5" ry="7"/><circle cx="6" cy="16" r="2.5" fill="var(--board-bg)"/><path d="M7 18q2 5 9 3"/></svg>';
  if (icon === "boardMultiSelect")
    return svg + '<rect x="3" y="3" width="17" height="16" rx="2" stroke-dasharray="3 3.1"/><path fill="currentColor" stroke="var(--board-bg)" stroke-width="1" d="M11 10l12 5-5 2-2 6z"/></svg>';
  if (icon === "boardStickyNote")
    return (
      svg +
      '<path d="M7 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9l7-7V6a2 2 0 0 0-2-2h-2"/><path d="M14 21v-5a2 2 0 0 1 2-2h5"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>'
    );
  if (icon === "boardLaser")
    return svg +
      '<g transform="rotate(-35 12 12)"><rect x="1" y="10" width="10.5" height="4" rx="1.4"/><path d="M8.5 10v4"/>' +
      '<path d="M14 12h5" stroke="var(--laser-color,#df3147)" stroke-width="1.5"/><circle cx="22" cy="12" r="2.2" fill="var(--laser-color,#df3147)" stroke="none"/></g></svg>';
  return quireIconRegistry.resolve(icon)?.svg;
}
