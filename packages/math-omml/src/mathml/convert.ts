import { parseMathLatex, renderMathML } from "@quirekit/math";
import { decodeFormula, decodeSlot } from "../decode/decode";
import { child, childrenOf, slotsOf, tagOf, valueOf } from "../decode/nodes";
import { joinTokens } from "../tokens/tokenize";
import type { OmmlElement, OmmlNode } from "../types";
import { element, withChildren } from "../xml/build";
import { baseColor, baseSize, isUnderlined, type VisibleFormat } from "./format";
import { fixedBrackets, prepareNodes, prepareStructure, type FormatContext, type FormatPainter } from "./prepare";
import { tableSpacing } from "./spacing";

/** Font size in points assumed when neither the formula nor the caller gives one. */
const defaultFontSize = 10.5;

/** Keeps a background as tall as the line the formula stands on. */
const lineStrut = '<mspace width="0em" height="0.95em" depth="0.22em"></mspace>';

/** Surroundings of a formula drawn from OMML. */
export interface OmmlMathMLOptions {
  /** Font size in points of the text around the formula, for characters without a size and spacing in twips. */
  readonly fontSize?: number | undefined;
}

/** Result of converting OMML for display. */
export interface OmmlMathMLResult {
  /** Complete `<math>` markup. */
  readonly mathml: string;
  /** Elements drawn as neutral boxes. */
  readonly approximations: readonly string[];
}

/**
 * Escapes text for MathML.
 * @param value - Raw text.
 * @returns Escaped text.
 */
function escapeMathML(value: string): string {
  return value.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}

/** Draws one formula: LaTeX describes the structure, and formatted parts are inserted where they stand. */
class FormulaDrawing implements FormatPainter {
  /** Drawn parts by stand-in identity. */
  private readonly parts = new Map<string, string>();
  /** Elements without a drawing. */
  readonly approximations = new Set<string>();
  /** Line through the content drawn last, continued by neighbouring text and structures deleted by the same reviewer. */
  private line: { readonly id: number; readonly color: string } | undefined;
  /** Number of lines so far. */
  private lineCount = 0;

  /**
   * Creates the drawing of one formula.
   * @param context - Formatting around the formula.
   */
  constructor(private context: FormatContext) {}

  /**
   * Renders LaTeX whose stand-ins are already drawn.
   * @param latex - Decoded source.
   * @returns MathML, or undefined when the source exceeds the grammar's limits.
   */
  private render(latex: string): string | undefined {
    const parsed = parseMathLatex(latex);
    if (!parsed.ok) return undefined;
    return renderMathML(parsed.document, {
      objects: (id) => {
        const drawn = this.parts.get(id);
        if (drawn === undefined) this.approximations.add("object");
        return drawn;
      }
    }).replace(/^<math\b[^>]*>|<\/math>$/gu, "");
  }

  /**
   * Registers a drawn part.
   * @param markup - MathML.
   * @returns Stand-in identity.
   */
  private register(markup: string): string {
    // Kept content is identified by eight hexadecimal digits, so shorter names never collide with it.
    const id = `p${this.parts.size}`;
    this.parts.set(id, markup);
    return id;
  }

  /**
   * Draws the content of a slot or formula.
   * @param node - Slot element.
   * @param decode - Writes prepared content as LaTeX.
   * @returns MathML.
   */
  slot(node: OmmlElement, decode: (node: OmmlElement) => string = decodeSlot): string {
    this.breakLine();
    const prepared = withChildren(node, prepareNodes(childrenOf(node), {}, this.context, this));
    return this.render(decode(prepared)) ?? `<mrow>${childrenOf(prepared).map(item => this.single(item)).join("")}</mrow>`;
  }

  /**
   * Draws one node of a formula that is too long to read as a whole.
   * @param node - Prepared node.
   * @returns MathML; a box when even this node exceeds the limits.
   */
  private single(node: OmmlNode): string {
    const tag = tagOf(node);
    if (tag === undefined || /Pr$/u.test(tag)) return "";
    const drawn = this.render(decodeSlot({ "m:e": [node] } as OmmlElement));
    if (drawn !== undefined) return drawn;
    if (tag === "m:oMath") return `<mrow>${childrenOf(node).map(item => this.single(item)).join("")}</mrow>`;
    this.approximations.add(tag);
    return "<mtext>□</mtext>";
  }

  /** @inheritdoc */
  text(tokens: Parameters<FormatPainter["text"]>[0], format: VisibleFormat): string {
    const { color, background, size, strike, struck } = format;
    // A lone character such as a prime is not always a complete source.
    let markup = this.render(joinTokens(tokens)) ?? `<mo>${escapeMathML(tokens.map(token => token.text ?? "").join(""))}</mo>`;
    if (strike) markup = `<menclose notation="horizontalstrike">${markup}</menclose>`;
    const scale = (size ?? this.context.size) / this.context.size;
    const attributes = [
      ...color === this.context.color ? [] : [`mathcolor="${color ?? "currentColor"}"`],
      ...background === this.context.background || background === undefined ? [] : [`mathbackground="${background}"`],
      ...scale === 1 ? [] : [`mathsize="${Number((scale * 100).toFixed(2))}%"`]
    ];
    attributes.push(...this.strike(struck));
    return this.register(attributes.length === 0 ? markup : `<mstyle ${attributes.join(" ")}>${markup}</mstyle>`);
  }

  /**
   * Continues or starts the line through deleted content. The layout engine draws it once everything has its place.
   * @param color - Color of the line, or undefined for content that was not deleted.
   * @returns Attributes marking the content.
   */
  private strike(color: string | undefined): readonly string[] {
    if (color === undefined) {
      this.breakLine();
      return [];
    }
    if (this.line?.color !== color) this.line = { id: ++this.lineCount, color };
    return [`data-math-struck="${this.line!.id} ${color}"`];
  }

  /** @inheritdoc */
  breakLine(): void {
    this.line = undefined;
  }

  /** @inheritdoc */
  structure(node: OmmlElement, color: string | undefined, struck: string | undefined): string {
    const outer = this.context, marks = this.strike(struck), { line } = this;
    this.context = { ...outer, color };
    const spacing = tableSpacing(node, outer.size / 2);
    let drawn = fixedBrackets(node) ? this.brackets(node)
      : this.render(decodeSlot({ "m:e": [prepareStructure(node, this.context, this)] } as OmmlElement)) ?? "<mtext>□</mtext>";
    this.context = outer;
    // The slots inside have lines of their own; what follows continues the one across the structure.
    this.line = line;
    if (spacing !== undefined) drawn = drawn.replace("<mtable", `<mtable ${spacing}`);
    const attributes = [...color === outer.color ? [] : [`mathcolor="${color ?? "currentColor"}"`], ...marks];
    return this.register(attributes.length === 0 ? drawn : `<mstyle ${attributes.join(" ")}>${drawn}</mstyle>`);
  }

  /** @inheritdoc */
  highlight(...[nodes, background, scope, top]: Parameters<FormatPainter["highlight"]>): string {
    const outer = this.context;
    this.context = { ...outer, background };
    const prepared = prepareNodes(nodes, scope, this.context, this);
    const drawn = this.render(decodeSlot({ "m:e": prepared } as OmmlElement)) ?? `<mrow>${prepared.map(item => this.single(item)).join("")}</mrow>`;
    this.context = outer;
    return this.register(`<mstyle mathbackground="${background}">${top ? lineStrut : ""}${drawn}</mstyle>`);
  }

  /**
   * Draws brackets that keep their natural size.
   * @param node - `m:d`.
   * @returns MathML.
   */
  private brackets(node: OmmlElement): string {
    const properties = child(node, "m:dPr");
    const mark = (name: string, fallback: string): string => {
      const character = valueOf(child(properties, name)) ?? fallback;
      return character === "" ? "" : `<mo stretchy="false">${escapeMathML(character)}</mo>`;
    };
    return `<mrow>${mark("m:begChr", "(")}${slotsOf(node, "m:e").map(slot => this.slot(slot)).join(mark("m:sepChr", "|"))}${mark("m:endChr", ")")}</mrow>`;
  }
}

/**
 * Converts any Word formula to MathML for display. Structure is drawn exactly like its LaTeX; colors, shading, lines,
 * local sizes, table spacing and fixed brackets are added where Word shows them. Deleted revisions are hidden. Theme colors and
 * character styles need `resolveOmmlFormat` first.
 * @param formula - `m:oMath` or `m:oMathPara`.
 * @param options - Surroundings of the formula.
 * @returns MathML and the elements that could only be drawn as boxes.
 */
export function ommlToMathML(formula: OmmlElement, options: OmmlMathMLOptions = {}): OmmlMathMLResult {
  const display = "m:oMathPara" in formula;
  const color = baseColor(formula);
  const drawing = new FormulaDrawing({ color, size: baseSize(formula) ?? (options.fontSize ?? defaultFontSize) * 2, top: true });
  const content = drawing.slot(display ? formula : element("m:oMathPara", [formula]), decodeFormula);
  const lined = isUnderlined(formula) ? `<menclose notation="bottom">${content}</menclose>` : content;
  const body = color === undefined ? lined : `<mstyle mathcolor="${color}">${lined}</mstyle>`;
  return { mathml: `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${display ? "block" : "inline"}">${body}</math>`, approximations: [...drawing.approximations] };
}
