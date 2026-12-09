/** Elements whose children after the first are drawn one size smaller. */
const scripted = new Set(["msub", "msup", "msubsup", "mmultiscripts"]);

/** One open element while scanning MathML. */
interface OpenElement {
  /** Element name. */
  readonly name: string;
  /** Element children seen so far. */
  children: number;
  /** Whether a fraction or script slot encloses this element's content. */
  readonly nested: boolean;
  /** Number of enclosing script slots; fractions keep the level of their surroundings. */
  readonly level: number;
  /** Whether a wrapper was opened before this element and must be closed after it. */
  readonly wrapped: boolean;
  /** Whether a script-level wrapper was opened before this element and must be closed after it. */
  readonly leveled: boolean;
}

/**
 * Applies Word's fraction sizes to MathML: only the outermost unskewed fraction of an inline
 * formula draws its numerator and denominator one size smaller; every other fraction keeps
 * the size of its surroundings, unlike TeX's progressively smaller fractions. Inside a script
 * the numerator and denominator also state the script level explicitly, because some renderers
 * shrink fraction parts in scripts even in display style.
 * @param mathml - Complete `<math>` markup.
 * @returns Markup with the fractions that keep their size wrapped in display style.
 */
export function applyWordFractionSizes(mathml: string): string {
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
    const wrapped = name === "mfrac" && (nested || (inline && /\bbevelled="true"/u.test(tag)));
    const leveled = parent?.wrapped === true && level > 0;
    if (!selfClosing) stack.push({ name, children: 0, nested, level, wrapped, leveled });
    const style = leveled ? `<mstyle scriptlevel="${level}">` : "";
    if (selfClosing) return leveled ? `${style}${tag}</mstyle>` : tag;
    return wrapped ? `${style}<mstyle displaystyle="true">${tag}` : `${style}${tag}`;
  };
  return mathml.replace(/<(\/?)([\w:-]+)[^>]*?(\/?)>/gu, (tag, closing: string, name: string, selfClosing: string) => {
    if (closing === "") return open(name, tag, selfClosing !== "");
    const element = stack.pop();
    return `${tag}${element?.wrapped === true ? "</mstyle>" : ""}${element?.leveled === true ? "</mstyle>" : ""}`;
  });
}
