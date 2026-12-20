import type { SourceBase } from "../../model/types";
import { decodeSourceText } from "../../text/codec";
import { ofdNamespace, sourceChildren } from "../../xml/parse";
import type { ArchiveFacts } from "../facts";
import type { ArchiveFinding, ArchivePart, OFDArchiveCheckItem } from "../types";
import { characterFindings } from "./charset";
import { explicitPaint, horizontalFactor, idlePaint } from "./paint";
import { profileFindings, resourceFindings } from "./resources";

/** @param base - Saved or received bytes, never an editing overlay.
 * @param parts - XML and resolved edges already used by the required checks.
 * @param facts - Font and closure evidence.
 * @returns Optional findings separately from the required resource classification.
 */
export function inspectGuidance(base: SourceBase, parts: ReadonlyMap<string, ArchivePart>, facts: ArchiveFacts) {
  const paths = facts.reachability.structural;
  const { misplaced, shared } = resourceFindings(base, parts, paths);
  const items: OFDArchiveCheckItem[] = [];
  const profiles: ArchiveFinding[] = [], paint: ArchiveFinding[] = [], layers: ArchiveFinding[] = [], text: ArchiveFinding[] = [];
  const styles = new Set<string>(), characters = new Map<number, Set<string>>();
  let hasText = false, hasTags = false;
  for (const path of paths) {
    const part = parts.get(path);
    if (!part?.root) continue;
    const root = part.root;
    if (root.localName === "CustomTags") hasTags = true;
    if (!["Page", "PageAnnot", "Res"].includes(root.localName)) continue;
    if (root.localName === "Res") profiles.push(...profileFindings(base, part, path));
    const stack = [root];
    while (stack.length) {
      const node = stack.pop()!;
      if (node.namespace !== ofdNamespace) continue;
      for (const child of node.children) stack.push(child);
      if (node.localName === "Layer" && node.attributes.get("Type")?.value === "Foreground"
        && sourceChildren(node, "TextObject").length) layers.push({ path, note: "前景层有文字，须核对正文归属" });
      if (node.localName === "TextObject" || node.localName === "Text") {
        hasText = true;
        const id = Number(node.attributes.get("Font")?.value), codes = sourceChildren(node, "TextCode");
        const values = characters.get(id) ?? new Set<string>();
        for (const code of codes) for (const character of decodeSourceText(code.text)) values.add(character);
        characters.set(id, values);
        if (horizontalFactor(node)) text.push({ path, note: "横向缩放仍由 CTM 表达" });
        if (new Set(codes.map(code => code.attributes.get("Y")?.value).filter(Boolean)).size > 1) {
          text.push({ path, note: "同一对象有多个文字基线，须核对是否跨行" });
        }
      }
      if (!node.localName.endsWith("Object")) continue;
      const idle = idlePaint(node), style = explicitPaint(node);
      if (idle.attributes.length || idle.children.length) paint.push({ path, note: node.localName + " 含未生效的绘制属性" });
      if (style && root.localName === "Page") {
        if (styles.has(style.definition)) paint.push({ path, note: "重复的直接颜色或线型可共用绘制参数" });
        styles.add(style.definition);
      }
    }
  }

  /** @param id - Stable identity. @param clause - National standard clause. @param title - Display label.
   * @param issues - Observed differences. @param detail - Evidence when no difference was found.
   * @param handling - Next action. @param review - Context still needed to decide.
   */
  function report(id: string, clause: string, title: string, issues: readonly ArchiveFinding[], detail: string,
    handling: string, review = false): void {
    items.push(Object.freeze({ id, clause, title, level: id === "resource-placement" ? "required" : "recommended",
      status: issues.length ? "fail" : review ? "unverified" : "pass",
      detail: issues.length ? issues.length + " 处待处理。" + issues[0]!.note + "。" : detail, handling,
      locations: Object.freeze(issues.slice(0, 5).map(item => item.path + "：" + item.note)) }));
  }
  const { missing, unknown } = characterFindings(facts, characters);
  report("resource-placement", "6.2.6 a", "按类型与引用范围登记资源", misplaced,
    "已核对公共资源、文档资源和仅在单页重复使用的图像资源。", "字型及颜色空间放公共资源，其他共用声明放文档资源。");
  report("layers", "6.2.4 a、c", "图层和内容流按原文语义组织", [],
    layers.length ? layers[0]!.path + " 的前景层有文字，请对照原文。" : hasText ? "须对照原文阅读顺序核对内容流。" : "未见需核对阅读顺序的原生文字。",
    "保持原绘制顺序，结合文档标引核实正文归属。", hasText);
  report("charset", "6.2.6 d", "使用字符具有 GB 18030 和统一字符编码映射", missing,
    unknown.length ? "缺少可独立核对的字符映射。" : "已核对实际用字的 GB 18030 解码和字型 cmap 映射。",
    "使用有对应字符映射的字型，保留原字形编号。", !!unknown.length);
  report("color-profile", "6.3.1 c", "已声明的颜色空间有匹配的颜色配置文件", profiles,
    "未发现缺失或头部、索引不匹配的配置。", "由来源方提供与实际颜色空间匹配的 ICC 文件。");
  report("paint-attributes", "6.3.3 c–e、6.4、6.6 e", "省略无效属性，共用直接颜色和线型", paint,
    "未发现无效修饰或可合并的重复简单属性组。", "保留具有继承或渐变语义的绘制属性。");
  report("shared-images", "6.5 a、6.8", "按图像与矢量图的复用范围注册", shared,
    "已核对直接复用对象的页面范围。", "跨页资源放文档中，仅同一页多次使用的资源放页面中。");
  report("text-runs", "6.6 a、d", "按行组织文字，横向缩放使用 HScale", text,
    hasText ? "已检查横向变换和文字基线，断行语义需结合原文核实。" : "没有原生文字。", "保持字形、位置及标引，避免拼接不同语义的文字。", hasText);
  report("custom-tags", "6.11", "保留自包含的自定义标引", [],
    hasTags ? "须由相应的标引解析器核对内容。" : "未发现自定义标引。", "核实标引描述的数据和引用。", hasTags);
  return items;
}
