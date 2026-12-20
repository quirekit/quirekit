import type { EditorZoomChoice, EditorZoomMenu } from "./types";

const presets = [25, 50, 60, 75, 100, 125, 150, 200, 300, 400] as const;

/**
 * Projects localized modes and numeric choices for a zoom selector.
 * @param menu - Active viewport and host-specific menu policy.
 * @returns Ordered options including a non-standard manual zoom when selected.
 */
export function projectZoomMenu(menu: EditorZoomMenu): EditorZoomChoice[] {
  const percent = `${menu.percent}%`;
  const items = menu.modes.map(mode => mode.value !== menu.value ? mode : {
    value: mode.value,
    label: menu.compact ? percent : `${mode.label} · ${percent}`
  });
  const values: number[] = [...presets];
  if (menu.includeEffective) {
    if (!values.includes(menu.percent)) values.push(menu.percent);
    values.sort((a, b) => a - b);
  } else if (!menu.modes.some(mode => mode.value === menu.value) && !values.some(n => String(n) === menu.value)) {
    items.push({ value: menu.value, label: `${menu.value}%` });
  }
  return items.concat(values.map(value => ({ value: String(value), label: `${value}%` })));
}

/**
 * Finds the next manual preset even when starting at a fitted scale.
 * @param percent - Current rendered percentage.
 * @param direction - Increase or decrease.
 * @param steps - Ascending percentage stops supported by the product.
 * @returns The nearest stop in that direction, if any.
 */
export function stepZoomPreset(percent: number, direction: 1 | -1, steps: readonly number[] = presets): number | undefined {
  if (direction > 0) return steps.find(step => step > percent);
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]!;
    if (step < percent) return step;
  }
  return undefined;
}
