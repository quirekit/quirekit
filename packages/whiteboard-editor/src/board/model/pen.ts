import type { PenSettings } from "./types";

const key = "quirekit:whiteboard:pen:1";

/** @param value - Persisted percentage. @returns Whether the control can represent it. */
function percentage(value: unknown): value is number {
  return typeof value === "number" && value >= 0 && value <= 100 && Number.isInteger(value);
}

/** @param win - Mount window. @returns Local preferences without any document data. */
export function loadSettings(win: Window): PenSettings {
  const state: PenSettings = {
    penOnly: null,
    pressure: 50,
    smoothing: 0,
    tilt: true,
    straighten: true,
    partial: false,
    eraserSize: 14,
    presets: []
  };
  try {
    const raw = JSON.parse(win.localStorage.getItem(key) ?? "{}");
    for (const name of ["penOnly", "tilt", "straighten", "partial"] as const)
      if (typeof raw[name] === "boolean") state[name] = raw[name];
    if (Number.isInteger(raw.eraserSize) && raw.eraserSize >= 2 && raw.eraserSize <= 96) state.eraserSize = raw.eraserSize;
    if (percentage(raw.pressure)) state.pressure = raw.pressure;
    if (percentage(raw.smoothing)) state.smoothing = raw.smoothing;
    if (Array.isArray(raw.presets))
      for (const entry of raw.presets.slice(0, 6)) {
        if (
          !entry ||
          typeof entry.brush !== "string" || entry.brush.length > 128 ||
          !/^#[\da-f]{6}$/i.test(entry.color) ||
          !Number.isInteger(entry.width) ||
          entry.width < 1 ||
          entry.width > 24 ||
          !percentage(entry.pressure) ||
          !percentage(entry.smoothing) ||
          typeof entry.tilt !== "boolean"
        )
          continue;
        const { brush, width, color, pressure, smoothing, tilt } = entry;
        state.presets.push({ brush, width, color, pressure, smoothing, tilt });
      }
  } catch {
    /* Private browsing can disable preference storage. */
  }
  return state;
}

/** @param win - Local preference scope. @param state - Active tools.
 * @returns Whether the changes can be reused after reopening.
 */
export function saveSettings(win: Window, state: PenSettings): boolean {
  try {
    win.localStorage.setItem(key, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
