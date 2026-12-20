import { QuireProseImage } from "../image/prose";
import { QuireProseSource } from "../content/code/prose";
import * as content from "./content";
import * as elements from "./elements";

/** Native semantic defaults for host renderers. Individual renderers may be overridden by the host. */
export const quireProseComponents = Object.freeze({
  h1: content.QuireProseH1,
  h2: content.QuireProseH2,
  h3: content.QuireProseH3,
  h4: content.QuireProseH4,
  h5: content.QuireProseH5,
  h6: content.QuireProseH6,
  a: elements.QuireProseA,
  strong: elements.QuireProseStrong,
  em: elements.QuireProseEm,
  b: elements.QuireProseB,
  i: elements.QuireProseI,
  cite: elements.QuireProseCite,
  dfn: elements.QuireProseDfn,
  var: elements.QuireProseVar,
  samp: elements.QuireProseSamp,
  small: elements.QuireProseSmall,
  mark: elements.QuireProseMark,
  del: elements.QuireProseDel,
  s: elements.QuireProseS,
  ins: elements.QuireProseIns,
  u: elements.QuireProseU,
  sub: elements.QuireProseSub,
  sup: elements.QuireProseSup,
  abbr: content.QuireProseAbbr,
  kbd: elements.QuireProseKbd,
  code: elements.QuireProseCode,
  br: elements.QuireProseBr,
  p: elements.QuireProseP,
  blockquote: elements.QuireProseBlockquote,
  pre: content.QuireProsePre,
  hr: elements.QuireProseHr,
  ul: elements.QuireProseUl,
  ol: elements.QuireProseOl,
  li: elements.QuireProseLi,
  dl: elements.QuireProseDl,
  dt: elements.QuireProseDt,
  dd: elements.QuireProseDd,
  table: content.QuireProseTable,
  thead: elements.QuireProseThead,
  tbody: elements.QuireProseTbody,
  tfoot: elements.QuireProseTfoot,
  tr: elements.QuireProseTr,
  th: elements.QuireProseTh,
  td: elements.QuireProseTd,
  caption: elements.QuireProseCaption,
  img: content.QuireProseImg,
  figure: elements.QuireProseFigure,
  figcaption: elements.QuireProseFigcaption,
});

/** Interactive images and source blocks for rich Markdown hosts. */
export const quireRichProseComponents = Object.freeze({ ...quireProseComponents, img: QuireProseImage, pre: QuireProseSource });
