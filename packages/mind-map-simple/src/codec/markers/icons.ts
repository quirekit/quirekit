import { mindMapMarkerGroupOf } from "@quirekit/mind-map";
import { mindMapMarkerGlyphs } from "./glyphs";

/** Marker fills by colour name; tags and priorities reuse them by position. */
export const mindMapMarkerColors = Object.freeze({
  red: "#e5484d", orange: "#f76b15", yellow: "#e2a300", green: "#30a46c", blue: "#3e7bfa", purple: "#8e4ec6", gray: "#8b8d98",
  "dark-blue": "#1e3a8a", "dark-green": "#196437", "dark-gray": "#4b4f58",
});
type Color = keyof typeof mindMapMarkerColors;
type Glyph = keyof typeof mindMapMarkerGlyphs;

/** Priority fills from 1 to 9. */
const priorityColors: readonly Color[] = ["red", "orange", "yellow", "green", "blue", "purple", "gray", "dark-blue", "dark-gray"];
/** Tag colour names that differ from the shared palette. */
const tagColors: Readonly<Record<string, Color>> = { "dark-purple": "purple", grey: "gray" };
/** Completed share of each task step, from 0 to 1. */
const taskShares: Readonly<Record<string, number>> = { oct: 1 / 8, quarter: 2 / 8, "3oct": 3 / 8, half: 4 / 8, "5oct": 5 / 8, "3quar": 6 / 8, "7oct": 7 / 8 };
/** Symbol glyphs, or literal text, with their fills. */
const symbols: Readonly<Record<string, readonly [Glyph | { readonly text: string }, Color, boolean]>> = {
  c_symbol_heart: ["heart", "red", true], c_symbol_like: ["like", "red", true], c_symbol_dislike: ["dislike", "blue", true],
  "symbol-pin": ["pin", "red", true], "symbol-idea": ["idea", "yellow", false], "symbol-lightning": ["lightning", "blue", true],
  c_symbol_hourglass: ["hourglass", "orange", false], c_symbol_telephone: ["telephone", "green", true], c_symbol_pen: ["pen", "orange", false],
  c_symbol_music: ["music", "purple", false], "symbol-entertainment": ["entertainment", "yellow", false], "symbol-100": [{ text: "100" }, "red", true],
  c_symbol_flight: ["flight", "blue", true], "symbol-run": ["run", "green", true], "symbol-exclam": [{ text: "!" }, "red", true],
  "symbol-question": [{ text: "?" }, "blue", true],
};

const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">';
/** @param color - Fill. @returns Full disc behind a white figure. */
const disc = (color: string): string => `<circle cx="12" cy="12" r="12" fill="${color}"/>`;
/** @param text - Short figure. @param size - Font size on the 24-unit grid. @returns Centred white text. */
const label = (text: string, size: number): string =>
  `<text x="12" y="12" dy=".36em" text-anchor="middle" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-size="${size}" font-weight="700" fill="#fff">${text}</text>`;
/** @param glyph - Lucide geometry. @param filled - Whether closed shapes are filled. @returns The glyph scaled into the disc. */
const figure = (glyph: Glyph, filled: boolean): string =>
  `<g transform="translate(5.5 5.5) scale(.5417)" fill="${filled ? "#fff" : "none"}" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${mindMapMarkerGlyphs[glyph]}</g>`;

/** @param share - Completed share between 0 and 1, exclusive. @returns Pie wedge starting at twelve o'clock. */
function wedge(share: number): string {
  const angle = share * 2 * Math.PI, x = 12 + 8 * Math.sin(angle), y = 12 - 8 * Math.cos(angle);
  return `<path d="M12 12V4A8 8 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}Z" fill="${mindMapMarkerColors.green}"/>`;
}

/** @param step - Task step after `task-`. @returns Progress ring, play, pause or done figure. */
function task(step: string): string {
  const green = mindMapMarkerColors.green;
  if (step === "done") return disc(green) + figure("check", false);
  const ring = `<circle cx="12" cy="12" r="10.75" fill="#fff" stroke="${green}" stroke-width="2.5"/>`;
  if (step === "start") return `${ring}<path d="M10 7.5v9l7-4.5z" fill="${green}"/>`;
  if (step === "pause") return `${ring}<path d="M9.5 8v8M14.5 8v8" stroke="${green}" stroke-width="2.5" stroke-linecap="round"/>`;
  return ring + wedge(taskShares[step]!);
}

/**
 * @param id - Admitted XMind marker identity.
 * @returns Self-contained SVG of the marker, the same on the canvas, in exports and in pickers; undefined for unknown identities.
 */
export function mindMapMarkerSvg(id: string): string | undefined {
  const group = mindMapMarkerGroupOf(id)?.group; if (!group) return undefined;
  const suffix = id.slice(id.indexOf("-") + 1);
  switch (group) {
    case "tag": {
      const color = mindMapMarkerColors[tagColors[suffix] ?? suffix as Color];
      return `${open}<circle cx="12" cy="12" r="10" fill="${color}"/><circle cx="12" cy="12" r="10" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="2"/></svg>`;
    }
    case "priority": return `${open}${disc(mindMapMarkerColors[priorityColors[Number(suffix) - 1]!])}${label(suffix, 15)}</svg>`;
    case "task": return `${open}${task(suffix)}</svg>`;
    case "flag": case "star": case "person": return `${open}${disc(mindMapMarkerColors[suffix as Color])}${figure(group, true)}</svg>`;
    case "symbol": {
      const [glyph, color, filled] = symbols[id]!;
      return `${open}${disc(mindMapMarkerColors[color])}${typeof glyph === "string" ? figure(glyph, filled) : label(glyph.text, glyph.text.length > 1 ? 10 : 16)}</svg>`;
    }
  }
}
