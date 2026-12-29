import { wordColumnGap, wordRowPitch } from "./spacing";

/** Width Word reserves for an empty slot, in em. */
const emptySlotWidth = 0.9;

/** Elements whose children after the first are drawn one size smaller. */
const scripted = new Set(["msub", "msup", "msubsup", "mmultiscripts"]);

/** Elements whose children after the first are limits above or below. */
const limited = new Set(["munder", "mover", "munderover"]);

/** One open element while scanning MathML. */
interface OpenElement {
  /** Element name. */
  readonly name: string;
  /** Element children seen so far. */
  children: number;
  /** Whether a fraction or script slot encloses this element's content. */
  readonly nested: boolean;
  /** Whether a limit above or below encloses this element's content. */
  readonly limit: boolean;
  /** Number of enclosing script slots; fractions keep the level of their surroundings. */
  readonly level: number;
  /** Whether a wrapper was opened before this element and must be closed after it. */
  readonly wrapped: boolean;
  /** Whether a script-level wrapper was opened before this element and must be closed after it. */
  readonly leveled: boolean;
}

/**
 * Applies the sizes and distances Word gives fractions, large operators, tables and empty slots to MathML. Only the outermost unskewed fraction of an inline
 * formula draws its numerator and denominator one size smaller; every other fraction keeps
 * the size of its surroundings, unlike TeX's progressively smaller fractions. Inside a script
 * the numerator and denominator also state the script level explicitly, because some renderers
 * shrink fraction parts in scripts even in display style.
 *
 * Large operators set their limits beside them wherever they are drawn small, that is in inline
 * formulas, fractions, scripts and limits, whatever position the formula asks for. The tables of
 * a displayed formula draw their cells as large as the formula itself. Rows keep a fixed distance between their baselines and
 * grow only where they would touch; `data-row-pitch` tells the renderer that distance.
 *
 * An empty slot is as wide as Word's dotted placeholder, which Word never prints.
 * @param mathml - Complete `<math>` markup.
 * @returns Markup in which these sizes are explicit.
 */
export function applyWordLayout(mathml: string): string {
  const inline = !/^<math\b[^>]*\bdisplay="block"/u.test(mathml);
  const stack: OpenElement[] = [];
  /**
   * Opens one element under the current parent.
   * @param name - Element name.
   * @param tag - Original start tag.
   * @param selfClosing - Whether the element has no content.
   * @returns Markup to emit.
   */
  const open = (name: string, tag: string, selfClosing: boolean): string => {
    const parent = stack.at(-1);
    const index = parent === undefined ? 0 : parent.children++;
    // A fraction or script slot makes everything inside it nested; the script base is not.
    const nested = parent !== undefined && (parent.nested || parent.name === "mfrac" || (scripted.has(parent.name) && index > 0));
    const level = (parent?.level ?? 0) + (parent !== undefined && scripted.has(parent.name) && index > 0 ? 1 : 0);
    const limit = parent !== undefined && (parent.limit || (limited.has(parent.name) && index > 0));
    if (name === "mo") tag = tag.replace('movablelimits="false"', 'movablelimits="true"');
    if (name === "mtable" && !inline && !nested && !limit) tag = tag.replace("<mtable", '<mtable displaystyle="true"');
    if (name === "mtable") {
      if (!tag.includes("columnspacing=")) tag = tag.replace(">", ` columnspacing="${wordColumnGap}em">`);
      if (!tag.includes("data-row-pitch=")) tag = tag.replace(">", ` data-row-pitch="${wordRowPitch}">`);
    }
    const wrapped = name === "mfrac" && (nested || (inline && /\bbevelled="true"/u.test(tag)));
    const leveled = parent?.wrapped === true && level > 0;
    if (!selfClosing) stack.push({ name, children: 0, nested, limit, level, wrapped, leveled });
    const style = leveled ? `<mstyle scriptlevel="${level}">` : "";
    if (selfClosing) return leveled ? `${style}${tag}</mstyle>` : tag;
    return wrapped ? `${style}<mstyle displaystyle="true">${tag}` : `${style}${tag}`;
  };
  return mathml.replaceAll("<mrow></mrow>", `<mrow><mspace width="${emptySlotWidth}em"></mspace></mrow>`).replace(/<(\/?)([\w:-]+)[^>]*?(\/?)>/gu, (tag, closing: string, name: string, selfClosing: string) => {
    if (closing === "") return open(name, tag, selfClosing !== "");
    const element = stack.pop();
    return `${tag}${element?.wrapped === true ? "</mstyle>" : ""}${element?.leveled === true ? "</mstyle>" : ""}`;
  });
}
