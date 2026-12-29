import { flowConnectorEffect } from "./draft";

/**
 * @param value - Finite authoring preset.
 * @returns Static vector thumbnail instructions with no independent animation clock.
 */
export function flowPlaybackPreview(value: string) {
  const link = "M4 22 H22 Q30 22 30 14 V10 Q30 6 38 6 H60";
  const box = "M21 5 H43 Q46 5 46 8 V20 Q46 23 43 23 H21 Q18 23 18 20 V8 Q18 5 21 5Z";
  const parts: { d: string; opacity?: number; fill?: string; stroke?: string; width?: number; dash?: string }[] = [];
  if (flowConnectorEffect(value)) {
    parts.push({ d: link, opacity: 0.24 });
    if (value.startsWith("flow-")) parts.push({ d: link, width: value === "flow-dot" ? 2.8 : 1.5,
      dash: value === "flow-dot" ? ".01 10" : value === "flow-beam" ? "10 24" : "4 5" });
    else if (value === "dot") parts.push({ d: "M27.5 14 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0", fill: "currentColor", stroke: "none" });
    else if (value === "beam") parts.push({ d: "M24 22 Q30 22 30 14 V10", width: 2 });
    else {
      parts.push({ d: "M25 6 H41 Q44 6 44 9 V19 Q44 22 41 22 H25 Q22 22 22 19 V9 Q22 6 25 6Z" });
      parts.push({ d: value === "vector" ? "M27 16 V13 M31 16 V10 M35 16 V14 M39 16 V8" : "M30 18 L33 10 L36 18 M31 15 H35" });
    }
  } else if (value === "halo") {
    for (const r of [4, 9, 13]) parts.push({ d: `M${32 - r} 14 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`, opacity: r === 4 ? 1 : r === 9 ? 0.5 : 0.2 });
  } else {
    parts.push({ d: box, opacity: value === "appear" ? 0.4 : 1 });
    if (value === "pulse") parts.push({ d: box, fill: "currentColor", opacity: 0.12 });
  }
  return parts;
}
