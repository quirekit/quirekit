import type { OFDSceneGroup, OFDScenePath, OFDSceneText } from "../../../../scene/types";
import { encodeOFDText, formatOFDBox } from "../../../../writer/format";
import { escapeAnnotationText as escape } from "../../../structure/annotations/write";
import { serializeSourcePath } from "../../../structure/paths/paint";
import type { StaticPlan } from "../types";
import { allocate } from "../xml";
import { stampGeometry, stampNumber, stampWindow } from "./geometry";
import type { StampResources } from "./resources";

const caps = { butt: "Butt", round: "Round", square: "Square" } as const;
const joins = { miter: "Miter", round: "Round", bevel: "Bevel" } as const;
const unsupported = "嵌套 OFD 章图含暂不能完整保留的绘制效果，未生成归档副本。";

/** @param value - Resolved scene color.
 * @returns Exact opaque RGB value for native drawing, or no paint. */
function solid(value: string): string | null {
  if (value === "none") return null;
  if (value === "#000000") return value;
  const match = /^rgba\((\d+),(\d+),(\d+),1\)$/u.exec(value);
  if (!match || match.slice(1).some(item => Number(item) > 255)) throw new Error(unsupported);
  return "#" + match.slice(1).map(item => Number(item).toString(16).padStart(2, "0")).join("");
}

/** @param text - Original scalar stream with scene-global character indices.
 * @returns Positioned runs, with glyph references made relative to their following TextCode. */
function lettering(text: OFDSceneText): string {
  let at = 0, next = 0, result = "";
  for (const code of text.codes) {
    const end = at + Array.from(code.text).length;
    while (next < text.glyphTransforms.length) {
      const map = text.glyphTransforms[next]!;
      if (map.codePosition >= end) break;
      if (map.codePosition < at || map.codePosition + map.codeCount > end || map.codeCount !== map.glyphs.length) {
        throw new Error("章图的字形映射跨越文字定位段或无法一一对应。");
      }
      result += `<ofd:CGTransform CodePosition="${map.codePosition - at}" CodeCount="${map.codeCount}" GlyphCount="${map.glyphs.length}">` +
        `<ofd:Glyphs>${map.glyphs.join(" ")}</ofd:Glyphs></ofd:CGTransform>`;
      next++;
    }
    const dx = code.deltaX ? ` DeltaX="${code.deltaX.map(stampNumber).join(" ")}"` : "";
    const dy = code.deltaY ? ` DeltaY="${code.deltaY.map(stampNumber).join(" ")}"` : "";
    result += `<ofd:TextCode X="${stampNumber(code.x)}" Y="${stampNumber(code.y)}"${dx}${dy}>` +
      `${escape(encodeOFDText(code.text))}</ofd:TextCode>`;
    at = end;
  }
  if (next !== text.glyphTransforms.length) throw new Error("章图的字形映射超出文字范围。");
  return result;
}

/** @param child - Native drawing to be kept without its actions.
 * @param geometry - Composed local clipping and position.
 * @param id - Fresh object ID in the outer document.
 * @param space - Explicit RGB space if required by that document.
 * @param font - Fresh font ID for a text object.
 * @returns Safe native markup without original package references. */
function drawing(child: OFDSceneText | OFDScenePath, geometry: ReturnType<typeof stampGeometry>,
  id: number, space?: string, font?: number): string {
  const { paint } = child;
  if (child.clips.length || paint.blendMode || paint.opacity !== 1 || paint.fillPattern || paint.fillShading || paint.strokeShading
    || paint.fillMesh || paint.strokeMesh || paint.fillRule !== "nonzero" || paint.dashOffset !== 0) throw new Error(unsupported);
  const color = solid(paint.stroke), fill = solid(paint.fill);
  const matrix = geometry.ctm.map(stampNumber).join(" ");
  if (child.kind === "path") {
    if (!color && !fill) throw new Error(unsupported);
    const xml = serializeSourcePath({
      id: String(id), boundary: geometry.boundary, commands: child.commands, fill,
      stroke: color ? { color, width: paint.lineWidth, dash: paint.dash, cap: caps[paint.cap], join: joins[paint.join] } : null
    }, space);
    return xml.replace("<ofd:PathObject ", `<ofd:PathObject CTM="${matrix}" `);
  }
  if (!font || !fill || color || child.charDirection || child.readDirection) throw new Error(unsupported);
  const rgb = [1, 3, 5].map(n => Number.parseInt(fill.slice(n, n + 2), 16)).join(" ");
  const ref = space ? ` ColorSpace="${space}"` : "";
  return `<ofd:TextObject ID="${id}" Boundary="${formatOFDBox(geometry.boundary)}" CTM="${matrix}"` +
    ` Font="${font}" Size="${stampNumber(child.size)}" HScale="${stampNumber(child.horizontalScale)}"` +
    ` Weight="${child.weight ?? 400}" Italic="${!!child.italic}" Fill="true" Stroke="false">` +
    `<ofd:FillColor${ref} Value="${rgb}"/>${lettering(child)}</ofd:TextObject>`;
}

/** @param plan - Original document and pending annotation.
 * @param group - Single-page OFD seal projected by the original reader.
 * @param page - Destination page of this placement.
 * @param resources - Shared declaration and asset allocator.
 * @returns A page frame and its ordered static drawings. */
export function vectorStampContent(plan: StaticPlan, group: OFDSceneGroup, page: string, resources: StampResources) {
  const source = resources.inspect(group, page);
  const window = stampWindow(plan, group), space = resources.rgb();
  const frame = formatOFDBox({ ...window, x: group.boundary.x + window.x, y: group.boundary.y + window.y });
  const content = group.children.map(child => {
    if (child.kind !== "path" && child.kind !== "text") throw new Error(unsupported);
    const font = child.kind === "text" ? resources.font(child.font, source) : undefined;
    return drawing(child, stampGeometry(group.ctm, window, child), allocate(plan), space, font);
  }).join("");
  return { frame, content };
}
