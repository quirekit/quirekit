import { drawingShapeCatalog, type DrawingPresetName } from "@quirekit/drawing-geometry";

/** Shared sizing for the icon grid and the geometry inside each option. */
export const shapeGalleryLayout = { columns: 12, size: 18 } as const;

/**
 * @param presets - Host-supported geometry, or the full catalog when omitted.
 * @param locale - Language of the host controls.
 * @returns Localized groups in the document catalog's order, without empty sections.
 */
export function projectShapeGallery(presets?: readonly DrawingPresetName[], locale = "zh-CN") {
  const offered = presets && new Set(presets);
  const english = locale.startsWith("en");
  return drawingShapeCatalog.map(group => ({
    id: group.id, label: group.label[english ? 1 : 0],
    items: group.items.filter(([preset]) => !offered || offered.has(preset))
      .map(([value, chinese, name]) => ({ value, label: english ? name : chinese }))
  })).filter(group => group.items.length);
}

/**
 * @param groups - Current gallery groups, including changes while the menu is open.
 * @param notify - Update or remove the host's transient preview.
 * @returns A single highlight across all listboxes belonging to this gallery.
 */
export function createShapeGalleryHighlight(groups: () => ReturnType<typeof projectShapeGallery>,
  notify: (preset: DrawingPresetName | null) => void) {
  let active: DrawingPresetName | null = null;
  /** @param value - Candidate option. @returns An offered preset, excluding unrelated slotted controls. */
  function resolve(value?: string | null) {
    if (value) for (const group of groups()) {
      const entry = group.items.find(item => item.value === value);
      if (entry) return entry.value;
    }
    return null;
  }
  /** @param value - The previous group can lose focus after another group gains it. Only leaving the gallery clears. */
  function highlight(value?: string | null): void {
    if (!value || value === active) return;
    const preset = resolve(value);
    if (preset) notify(active = preset);
  }
  /** @param target - Pointer hit. @param surface - Bounds of the menu that owns this preview. */
  function pointerOver(target: EventTarget | null, surface: Element): void {
    const option = (target as Element | null)?.closest<HTMLElement>('[role="option"][data-value]');
    if (option && surface.contains(option)) highlight(option.dataset.value);
  }
  /** Restore the original geometry only once on blur, pointer exit or disposal. */
  function clear(): void {
    if (active === null) return;
    active = null;
    notify(null);
  }
  return { resolve, highlight, pointerOver, clear };
}
