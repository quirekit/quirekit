import { createElement, type ComponentPropsWithRef, type JSX } from "react";
import { withRef } from "../shared/react";
import { cx } from "../shared/classes";

/** @param tag - Semantic HTML tag. @returns A typed wrapper forwarding intrinsic attributes without additional markup. */
function nativeElement<Tag extends keyof JSX.IntrinsicElements>(tag: Tag) {
  /** @param props - Native content and attributes for the chosen tag. @returns A single styled native element. */
  const ProseElement = /* @__PURE__ */ withRef(function ProseElement(props: ComponentPropsWithRef<Tag>) {
    return createElement(tag, { ...props, className: cx("qk-prose-node", props.className) });
  }, "QuireProse" + tag.charAt(0).toUpperCase() + tag.slice(1));
  return ProseElement;
}

export const QuireProseA = nativeElement("a");
export const QuireProseStrong = nativeElement("strong");
export const QuireProseEm = nativeElement("em");
export const QuireProseB = nativeElement("b");
export const QuireProseI = nativeElement("i");
export const QuireProseCite = nativeElement("cite");
export const QuireProseDfn = nativeElement("dfn");
export const QuireProseVar = nativeElement("var");
export const QuireProseSamp = nativeElement("samp");
export const QuireProseSmall = nativeElement("small");
export const QuireProseMark = nativeElement("mark");
export const QuireProseDel = nativeElement("del");
export const QuireProseS = nativeElement("s");
export const QuireProseIns = nativeElement("ins");
export const QuireProseU = nativeElement("u");
export const QuireProseSub = nativeElement("sub");
export const QuireProseSup = nativeElement("sup");
export const QuireProseKbd = nativeElement("kbd");
export const QuireProseCode = nativeElement("code");
export const QuireProseBr = nativeElement("br");
export const QuireProseP = nativeElement("p");
export const QuireProseBlockquote = nativeElement("blockquote");
export const QuireProseHr = nativeElement("hr");
export const QuireProseUl = nativeElement("ul");
export const QuireProseOl = nativeElement("ol");
export const QuireProseLi = nativeElement("li");
export const QuireProseDl = nativeElement("dl");
export const QuireProseDt = nativeElement("dt");
export const QuireProseDd = nativeElement("dd");
export const QuireProseThead = nativeElement("thead");
export const QuireProseTbody = nativeElement("tbody");
export const QuireProseTfoot = nativeElement("tfoot");
export const QuireProseTr = nativeElement("tr");
export const QuireProseTh = nativeElement("th");
export const QuireProseTd = nativeElement("td");
export const QuireProseCaption = nativeElement("caption");
export const QuireProseFigure = nativeElement("figure");
export const QuireProseFigcaption = nativeElement("figcaption");
