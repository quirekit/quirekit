import type { OFDSceneFont, OFDSceneGroup } from "../../../../scene/types";
import { detectSfntType } from "../../../../text/font-subset/sfnt";
import { escapeAnnotationText as escape } from "../../../structure/annotations/write";
import { ofdNamespace, sourceChild, sourceChildren } from "../../../xml/parse";
import type { SourceElement } from "../../../xml/types";
import type { OFDArchiveProjection } from "../../types";
import type { StaticPlan } from "../types";
import { allocate, editsFor, insertLocation, newPath } from "../xml";
import { inspectStampSource, requireStampEvidence } from "./source";

/** A single destination document's seal resource scope. */
export class StampResources {
  private readonly sources = new Map<string, ReadonlyMap<string, SourceElement>>();
  private readonly fonts = new Map<string, number>();
  private readonly declarations: string[] = [];
  private readonly unresolved = new Set<string>();
  private readonly defer: boolean;
  private space: number | undefined;

  /** @param plan - Transaction that owns all inserted resource and drawing IDs.
   * @param evidence - Diagnostic scope and host authorization for missing stamp fonts. */
  constructor(private readonly plan: StaticPlan, evidence: OFDArchiveProjection) {
    this.defer = !!evidence.deferStampFontBinding;
    for (const item of evidence.signedScene?.diagnostics ?? []) {
      if (item.code !== "host-font") this.unresolved.add(item.pagePath);
    }
  }

  /** @param group - Original protected appearance.
   * @param page - Physical page on which any recovery was reported.
   * @returns Font declarations of the original picture, checked once per signed asset. */
  inspect(group: OFDSceneGroup, page: string): ReadonlyMap<string, SourceElement> {
    const signature = group.stamp!.signaturePath;
    return requireStampEvidence(group, this.defer, !this.unresolved.has(page), () => {
      let source = this.sources.get(signature);
      if (!source) this.sources.set(signature, source = inspectStampSource(this.plan, signature));
      return source;
    });
  }

  /** @returns A dedicated uncalibrated RGB space when the outer document uses a different default. */
  rgb(): string | undefined {
    const { base, documentPath } = this.plan;
    if (!sourceChild(sourceChild(base.xml.get(documentPath)!.root, "CommonData")!, "DefaultCS")) return undefined;
    return String(this.space ??= allocate(this.plan));
  }

  /**
   * Copy only an original declared face. A request for an external face stays unbound until the normal
   * archive font provider has checked the physical program against the original name.
   * @param font - Isolated scene font, including its original bytes when embedded.
   * @param source - Original seal dictionary.
   * @returns Document-wide font ID shared by all placements of the same embedded resource.
   */
  font(font: OFDSceneFont, source: ReadonlyMap<string, SourceElement>): number {
    const previous = this.fonts.get(font.id);
    if (previous !== undefined) return previous;
    const node = source.get(font.id);
    if (!node || !font.name.trim() || node.attributes.get("FontName")?.value !== font.name || font.missingFile
      || sourceChildren(node, "FontFile").length !== Number(!!font.data)
      || (node.attributes.get("Charset")?.value ?? "unicode") !== "unicode") {
      throw new Error("嵌套 OFD 章图的字体声明、编码或文件无法确认。");
    }
    const id = allocate(this.plan);
    let file = "";
    if (font.data) {
      const type = detectSfntType(font.data);
      if (!type) throw new Error("嵌套 OFD 章图的嵌入字体不是可核验的独立字型。");
      const name = `StampFont-${id}.${type}`;
      this.plan.writes.set(newPath(this.plan, "ArchiveRes/" + name), font.data.slice());
      file = `<ofd:FontFile>${name}</ofd:FontFile>`;
    }
    const attributes = ["FontName", "FamilyName", "Charset", "Italic", "Bold", "Serif", "FixedWidth"].map(name => {
      const value = node.attributes.get(name)?.value;
      return value === undefined ? "" : ` ${name}="${escape(value)}"`;
    }).join("");
    this.declarations.push(`<ofd:Font ID="${id}"${attributes}>${file}</ofd:Font>`);
    this.fonts.set(font.id, id);
    return id;
  }

  /** Publish checked seal fonts and colours before document-private resources, in schema order. */
  write(): void {
    if (!this.fonts.size && !this.space) return;
    const plan = this.plan, path = newPath(plan, "ArchiveStampPublic.xml");
    const colors = this.space ? `<ofd:ColorSpaces><ofd:ColorSpace ID="${this.space}" Type="RGB"/></ofd:ColorSpaces>` : "";
    const fonts = this.fonts.size ? `<ofd:Fonts>${this.declarations.join("")}</ofd:Fonts>` : "";
    plan.writes.set(path, new TextEncoder().encode(`<ofd:Res xmlns:ofd="${ofdNamespace}" BaseLoc="ArchiveRes">${colors}${fonts}</ofd:Res>`));
    const common = sourceChild(plan.base.xml.get(plan.documentPath)!.root, "CommonData")!;
    editsFor(plan, plan.documentPath).push(insertLocation(common, ["DocumentRes", "TemplatePage", "DefaultCS"], "PublicRes", path));
  }
}
