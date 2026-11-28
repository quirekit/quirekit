// Generates the files of the pre-release reader check in docs/changes/ofd-semantic-editing/reader-compatibility.zh-CN.md:
// one sample per problem class found in third-party readers, written by this package's writer and preservation entry.
// Fonts are embedded as subsets the way saved and exported documents embed them.
// Manual only. Build this package first, then: node packages/ofd/scripts/reader-checklist-samples.mjs <output directory>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { create } from "fontkit";
import { createOFDTextCode, OFDDocument, subsetOFDFont } from "../dist/index.mjs";
import { openOFDSource } from "../dist/preservation/index.mjs";

const out = process.argv[2];
if (!out) {
  console.error("用法：node packages/ofd/scripts/reader-checklist-samples.mjs <输出目录>");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
const require = createRequire(import.meta.url);
const fontBytes = readFileSync(
  resolve(dirname(require.resolve("@embedpdf/fonts-sc")), "../fonts/NotoSansHans-Regular.otf")
);
const face = create(fontBytes);

// Every line of the sample, numbered as in the check table; item 13 is written by the edit below.
const text = {
  spaces: "1 空格：QuireKit OFD 编辑器 · 第 1 页 共 3 页",
  edges: " 2 首尾空格 ",
  italic: "3 斜体 Italic fjgyq 斜体中文",
  descenders: "4 下行字母 gjpqy 与中文混排",
  punctuation: "5 行末标点，句号。引号“”括号（）",
  substituted: "6 ABC",
  goto: "7 跳到第 3 页 (20, 100)",
  bookmark: "8 跳到书签“裁剪”",
  uri: "9 打开网址 https://quirekit.com",
  attachment: "10 打开附件 核对附件.txt",
  clip: "12 裁剪：红块应只填满灰框左半",
  edited: "  13 保存后的空格：前后各两个，中间  两个  "
};

// Two subset paths, as the editor's save and Classic export use them: a compact subset for text drawn through the cmap,
// and a subset keeping glyph numbering for text whose glyph mappings address glyphs by ID. Printable ASCII stays.
const ascii = Array.from({ length: 0x5f }, (_, index) => 0x20 + index);
const codesOf = value => Array.from(value, character => character.codePointAt(0));
const { substituted, ...cmapText } = text;
const replacement = face.glyphForCodePoint(0x42).id;
const compact = await subsetOFDFont(fontBytes, {
  codePoints: [...ascii, ...codesOf(Object.values(cmapText).join(""))]
});

const numbered = await subsetOFDFont(fontBytes, {
  codePoints: [...ascii, ...codesOf(substituted)],
  glyphIds: [replacement],
  retainGlyphIds: true
});

/**
 * Writes one line of embedded-font text in a frame 1.6 em high, baseline at 1.2 em.
 * @param page - Page to draw on.
 * @param font - Embedded font.
 * @param value - Line text.
 * @param x - Frame left in millimetres.
 * @param y - Frame top in millimetres.
 * @param extra - Further drawing options, such as size, colour, actions or glyph mappings.
 */
function line(page, font, value, x, y, extra = {}) {
  const size = extra.size ?? 5;
  page.drawText(value, {
    boundary: { x, y, width: 170, height: size * 1.6 },
    font,
    size,
    codes: [createOFDTextCode(value, font, { x: 0, y: size * 1.2, size })],
    ...extra
  });
}

// Reader check sample: text, glyph substitution, jumps, attachment and clips.
const document = OFDDocument.create({ metadata: { title: "阅读器核对样例" } });
const font = document.embedFont(compact, { fontName: "Noto Sans Hans" });
const mappedFont = document.embedFont(numbered, { fontName: "Noto Sans Hans Mapped" });
const [textPage, jumpPage, clipPage] = [1, 2, 3].map(() =>
  document.addPage({ width: 210, height: 297 })
);
const link = { fillColor: { value: [40, 80, 200] } };
line(textPage, font, text.spaces, 20, 20);
line(textPage, font, text.edges, 20, 32);
line(textPage, font, text.italic, 20, 44);
line(textPage, font, text.descenders, 20, 56);
line(textPage, font, text.punctuation, 20, 68);
// Item 6: the mapping draws "B" in place of the "A" the text says; a reader using the mapping shows "6 BBC".
line(textPage, mappedFont, substituted, 20, 80, {
  glyphTransforms: [{ codePosition: 2, codeCount: 1, glyphs: [replacement] }]
});
line(jumpPage, font, text.goto, 20, 20, {
  ...link,
  actions: [{ type: "goto", destination: { page: clipPage, type: "XYZ", left: 20, top: 100 } }]
});
line(jumpPage, font, text.bookmark, 20, 32, {
  ...link,
  actions: [{ type: "goto-bookmark", bookmark: "裁剪" }]
});
line(jumpPage, font, text.uri, 20, 44, {
  ...link,
  actions: [{ type: "uri", uri: "https://quirekit.com" }]
});

const attachment = document.addAttachment(new TextEncoder().encode("附件内容\n"), {
  name: "核对附件.txt",
  format: "txt"
});

line(jumpPage, font, text.attachment, 20, 56, {
  ...link,
  actions: [{ type: "goto-attachment", attachment, newWindow: true }]
});
document.addBookmark({
  name: "裁剪",
  destination: { page: clipPage, type: "XYZ", left: 20, top: 20 }
});
document.addOutline({
  title: "11 大纲：文字",
  destination: { page: textPage, type: "XYZ", left: 20, top: 20 },
  children: [
    { title: "跳转", destination: { page: jumpPage, type: "XYZ", left: 20, top: 20 } },
    { title: "裁剪", destination: { page: clipPage, type: "FitH", top: 20 } }
  ]
});
line(clipPage, font, text.clip, 20, 20);

const square = [
  { type: "move", x: 0, y: 0 },
  { type: "line", x: 10, y: 0 },
  { type: "line", x: 10, y: 10 },
  { type: "line", x: 0, y: 10 },
  { type: "close" }
];

clipPage.drawPath({
  boundary: { x: 20, y: 34, width: 20, height: 10 },
  commands: [
    { type: "move", x: 0, y: 0 },
    { type: "line", x: 20, y: 0 },
    { type: "line", x: 20, y: 10 },
    { type: "line", x: 0, y: 10 },
    { type: "close" }
  ],
  strokeColor: { value: [128, 128, 128] }
});
clipPage.drawPath({
  boundary: { x: 20, y: 34, width: 20, height: 10 },
  commands: square,
  ctm: [2, 0, 0, 1, 0, 0],
  fillColor: { value: [220, 30, 30] },
  clips: [{ boundary: { x: 0, y: 0, width: 10, height: 10 }, commands: square }]
});
// The writer has no italic option: item 3's text object gets the attribute after writing.
const entries = unzipSync(await document.save());
const italicPage = Object.keys(entries).find(path => path.endsWith("Page_0/Content.xml"));
entries[italicPage] = strToU8(
  strFromU8(entries[italicPage]).replace(
    /(<ofd:TextObject\b[^>]*?)(>\s*(?:<ofd:[A-Za-z]+\b[^>]*\/>\s*)*<ofd:TextCode[^>]*>3 斜体)/u,
    '$1 Italic="true"$2'
  )
);
const written = zipSync(entries);
writeFileSync(join(out, "reader-checklist.ofd"), written);

// Item 13: the same file saved through the preservation entry after an edit that adds edge and repeated spaces.
const source = openOFDSource(written);
const edited = source.objects.find(object => object.text?.codes[0]?.text.startsWith("1 空格"));
const code = edited.text.codes[0];
const advance = (face.glyphForCodePoint(0x20).advanceWidth * 5) / face.unitsPerEm;
writeFileSync(
  join(out, "reader-checklist-edited.ofd"),
  source
    .apply([
      {
        type: "set-text-code",
        key: edited.key,
        index: 0,
        code: {
          text: text.edited,
          x: code.x,
          y: code.y,
          deltaX: Array.from(text.edited)
            .slice(1)
            .map(() => advance * 2)
        }
      }
    ])
    .save()
);

// Item 14: DocType OFD-A, outside the appendix schema's fixed value; readers should still open it.
const archive = unzipSync(written);
archive["OFD.xml"] = strToU8(
  strFromU8(archive["OFD.xml"]).replace('DocType="OFD"', 'DocType="OFD-A"')
);
writeFileSync(join(out, "reader-checklist-ofd-a.ofd"), zipSync(archive));
console.log(
  `已写入 ${out}：reader-checklist.ofd（${Math.round(written.byteLength / 1024)} KB）、reader-checklist-edited.ofd、reader-checklist-ofd-a.ofd`
);
