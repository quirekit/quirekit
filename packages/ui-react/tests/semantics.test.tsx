import { createElement, type ElementType } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, test } from "vitest";
import { QuireCard, QuireSeparator, QuireSpace, QuireTypography } from "../src/layout";
import { QuireProseFiles, QuireProseP, quireProseComponents as prose } from "../src/prose";
import { QuireLocaleProvider } from "../src/providers/context";

test("renders every native Prose tag with its own semantics, consumer attributes and a shared recipe", () => {
  expect(Object.isFrozen(prose)).toBe(true);
  expect(prose.p).toBe(QuireProseP);
  expect(prose).not.toHaveProperty("script");
  for (const [tag, Element] of Object.entries(prose)) {
    const props = { className: "custom", "data-identity": tag, ...(tag === "img" && { src: "/cover.svg", alt: "Cover" }) };
    const html = render(createElement(Element as ElementType, props, ...(["br", "hr", "img"].includes(tag) ? [] : ["Document"])));
    expect(html, tag).toMatch(new RegExp(tag === "table" ? '^<div class="qk-prose-table" tabIndex="0"><table\\b' : "^<" + tag + "\\b", "i"));
    expect(html).toContain('class="qk-prose-node custom"');
    expect(html).toContain('data-identity="' + tag + '"');
    if (!["br", "hr", "img"].includes(tag)) expect(html).toContain("Document");
  }
});

test("keeps attributes on lists, table cells, links and paragraph images", () => {
  const html = render(<article>
    <prose.ol start={3} reversed><prose.li value={9}>Last</prose.li></prose.ol>
    <prose.table aria-label="Plan"><prose.tbody><prose.tr><prose.th colSpan={2} scope="row">Time</prose.th></prose.tr></prose.tbody></prose.table>
    <prose.p><prose.a href="/more"><prose.img src="/guide.svg" alt="Guide" width={320} /></prose.a></prose.p>
  </article>);
  expect(html).toMatch(/<ol[^>]*start="3"[^>]*reversed[^>]*><li[^>]*value="9"/);
  expect(html).toMatch(/<table[^>]*aria-label="Plan"/);
  expect(html).toMatch(/<th[^>]*colspan="2"[^>]*scope="row"/i);
  expect(html).toMatch(/<p[^>]*><a[^>]*href="\/more"[^>]*><img[^>]*alt="Guide"/);
  expect(html).toContain('loading="lazy"');
  expect(html).toContain('decoding="async"');
  expect(html.match(/<div/g)).toHaveLength(1);
});

test("keeps heading IDs and encoded permalinks independent of native attributes", () => {
  const id = "计划 & 进展";
  for (const Heading of [prose.h1, prose.h2, prose.h3, prose.h4, prose.h5, prose.h6]) {
    const markup = render(<Heading id={id} aria-describedby="note">Title</Heading>);
    expect(markup).toContain('id="计划 &amp; 进展"');
    expect(markup).toContain('aria-describedby="note"');
    expect(markup).toContain('href="#' + encodeURIComponent(id) + '"');
    expect(render(<Heading id={id} anchor={false}><a href="/target">Link</a></Heading>).match(/<a /g)).toHaveLength(1);
    expect(render(<Heading>Title</Heading>)).not.toContain("<a ");
  }
});

test("escapes code and passes parser metadata to custom content only", () => {
  const code = "<script>bad()</script>\n";
  const plain = render(<prose.pre code={code} filename="test.js" language="js" highlights={[2]} meta="details" />);
  expect(plain).toContain('aria-label="test.js"');
  expect(plain).toContain("&lt;script&gt;bad()&lt;/script&gt;\n");
  expect(plain).not.toMatch(/ (?:language|code|filename|highlights|meta)=/);
  const rich = render(<prose.pre code={code} language="js">{info => <prose.code>{info.language}</prose.code>}</prose.pre>);
  expect(rich).toMatch(/<code[^>]*>js<\/code>/);
  expect(rich).not.toContain("script");
});

test("composes readable spacing, labelled separators and article card sections", () => {
  const html = render(<QuireSpace as="ol" orientation="vertical" gap="section" columnGap={0} justify="between" block>
    <li><QuireCard as="article" titleAs="h2" title={<strong>Notes</strong>} divided footer="Done">Text</QuireCard></li>
  </QuireSpace>);
  expect(html).toContain("qk-space--vertical qk-space--block");
  expect(html).not.toContain("qk-space--wrap");
  expect(html).toContain("row-gap:var(--qk-space-section);column-gap:0px;align-items:stretch;justify-content:space-between");
  expect(html).toMatch(/<article[^>]*aria-labelledby="([^"]+)"[^>]*>.*<h2[^>]*id="\1"[^>]*><strong>Notes<\/strong>/);
  expect(html.match(/qk-card__section--divided/g)).toHaveLength(2);
  expect(render(<QuireCard header="Custom" title="Default" divided footer="End" />)).not.toMatch(/Default|qk-card__body/);
  expect(render(<QuireSeparator orientation="vertical" />)).toContain("qk-separator--inline");
  const line = render(<QuireSeparator position="start" type="dashed" label="Line">Custom</QuireSeparator>);
  expect(line).toMatch(/role="separator".*aria-labelledby="([^"]+)".*<span id="\1"[^>]*>Custom/);
  expect(line.match(/qk-separator__line/g)).toHaveLength(1);
  expect(render(<QuireSeparator label="Line" decorative />)).not.toMatch(/aria-labelledby|aria-orientation/);
});

test("uses heading roles, anchor attributes and keyboard accessible abbreviations without native tooltip duplicates", () => {
  const markup = render(<QuireTypography as="a" href="/about" title="Info" variant="heading">About</QuireTypography>);
  expect(markup).toContain("qk-typography qk-type-heading");
  expect(markup).toContain('href="/about"');
  expect(markup).toContain('title="Info"');
  expect(render(<QuireTypography as="code" codeStyle="inline">abc</QuireTypography>)).toContain("qk-typography--inline-code");
  const abbreviated = render(<prose.p><prose.abbr title="Application" id="api">API</prose.abbr></prose.p>);
  expect(abbreviated).toContain('id="api"');
  expect(abbreviated).toMatch(/tabindex="0"/i);
  expect(abbreviated).not.toMatch(/<button|<div| title=/);
  expect(render(<QuireTypography as="abbr" title=" ">API</QuireTypography>)).not.toMatch(/tabindex|data-qk-abbr| title=/i);
});

test("renders only the active file and falls back to the first available source", () => {
  const files = ["read.ts", "write.ts"];
  const html = render(<QuireLocaleProvider locale="en">
    <QuireProseFiles files={files} value="missing">{name => <pre>{name}</pre>}</QuireProseFiles>
  </QuireLocaleProvider>);
  expect(html).toContain('aria-label="Source file"');
  expect(html).toContain('data-source-file="read.ts"><pre>read.ts</pre>');
  expect(html).not.toContain("<pre>write.ts");
  expect(render(<QuireProseFiles files={["only"]}>{name => name}</QuireProseFiles>)).not.toContain("combobox");
  expect(render(<QuireProseFiles files={[]}>{name => name}</QuireProseFiles>)).not.toContain("data-source-file");
});
