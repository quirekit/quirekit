/**
 * Joins Unicode-range TrueType chunks cut from one family back into a single
 * static face for PDF subsetting.
 *
 * Chunks renumber their glyphs, so every mapped glyph and its composite
 * components receive new identifiers in the joined face. Layout tables
 * (GSUB, GPOS, GDEF) are not carried over: the PDF writer places supplemental
 * glyphs by their advances and reads only outlines, metrics and the
 * character map.
 */

/**
 * @param {Uint8Array} bytes - Decompressed sfnt data.
 * @returns {Map<string, DataView>} Table views keyed by tag.
 */
function readTables(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = new Map();
  for (let index = 0; index < view.getUint16(4); index++) {
    const record = 12 + index * 16;
    const tag = String.fromCharCode(...bytes.subarray(record, record + 4));
    tables.set(tag, new DataView(bytes.buffer, bytes.byteOffset + view.getUint32(record + 8), view.getUint32(record + 12)));
  }
  return tables;
}

/**
 * @param {DataView} cmap - Character map table.
 * @returns {Map<number, number>} Unicode code points mapped to glyph identifiers.
 */
function readCharacterMap(cmap) {
  const map = new Map();
  for (let index = 0; index < cmap.getUint16(2); index++) {
    const record = 4 + index * 8;
    if (cmap.getUint16(record) !== 3 && cmap.getUint16(record) !== 0) continue;
    const at = cmap.getUint32(record + 4), format = cmap.getUint16(at);
    if (format === 12) {
      for (let group = 0; group < cmap.getUint32(at + 12); group++) {
        const entry = at + 16 + group * 12, start = cmap.getUint32(entry), end = cmap.getUint32(entry + 4);
        for (let code = start; code <= end; code++) map.set(code, cmap.getUint32(entry + 8) + code - start);
      }
    } else if (format === 4) {
      const segments = cmap.getUint16(at + 6) / 2, ends = at + 14, starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2, ranges = deltas + segments * 2;
      for (let segment = 0; segment < segments; segment++) {
        const start = cmap.getUint16(starts + segment * 2), end = cmap.getUint16(ends + segment * 2);
        const delta = cmap.getInt16(deltas + segment * 2), range = cmap.getUint16(ranges + segment * 2);
        for (let code = start; code <= end && code !== 0xffff; code++) {
          let glyph = range ? cmap.getUint16(ranges + segment * 2 + range + (code - start) * 2) : code;
          if (range && glyph) glyph += delta;
          else if (!range) glyph += delta;
          if (glyph & 0xffff) map.set(code, glyph & 0xffff);
        }
      }
    }
  }
  return map;
}

/**
 * @param {Map<string, DataView>} tables - One chunk.
 * @param {number} glyph - Glyph identifier in the chunk.
 * @returns {Uint8Array} The glyph program, empty for a blank glyph.
 */
function glyphData(tables, glyph) {
  const loca = tables.get("loca"), glyf = tables.get("glyf");
  const long = tables.get("head").getInt16(50) === 1;
  const start = long ? loca.getUint32(glyph * 4) : loca.getUint16(glyph * 2) * 2;
  const end = long ? loca.getUint32(glyph * 4 + 4) : loca.getUint16(glyph * 2 + 2) * 2;
  return new Uint8Array(glyf.buffer, glyf.byteOffset + start, end - start);
}

/**
 * @param {Map<string, DataView>} tables - One chunk.
 * @param {number} glyph - Glyph identifier in the chunk.
 * @returns {[number, number]} Advance width and left side bearing.
 */
function metrics(tables, glyph) {
  const hmtx = tables.get("hmtx"), count = tables.get("hhea").getUint16(34);
  const advance = hmtx.getUint16(Math.min(glyph, count - 1) * 4);
  const bearing = glyph < count ? hmtx.getInt16(glyph * 4 + 2) : hmtx.getInt16(count * 4 + (glyph - count) * 2);
  return [advance, bearing];
}

/**
 * @param {Uint8Array} data - Composite glyph program.
 * @returns {number[]} Byte offsets of each component's glyph identifier.
 */
function componentOffsets(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength), offsets = [];
  let at = 10, flags;
  do {
    flags = view.getUint16(at);
    offsets.push(at + 2);
    at += 4 + (flags & 0x1 ? 4 : 2) + (flags & 0x8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
  } while (flags & 0x20);
  return offsets;
}

/**
 * @param {number[]} codes - Sorted BMP code points. @param {Map<number, number>} glyphs - Joined mapping.
 * @returns {Uint8Array} A format 4 subtable.
 */
function format4(codes, glyphs) {
  const segments = [];
  for (const code of codes) {
    const last = segments.at(-1);
    if (last && last.end + 1 === code && glyphs.get(last.end) + 1 === glyphs.get(code)) last.end = code;
    else segments.push({ start: code, end: code });
  }
  segments.push({ start: 0xffff, end: 0xffff });
  const count = segments.length, length = 16 + count * 8, view = new DataView(new ArrayBuffer(length));
  const log = Math.floor(Math.log2(count));
  view.setUint16(0, 4); view.setUint16(2, length); view.setUint16(6, count * 2);
  view.setUint16(8, 2 ** (log + 1)); view.setUint16(10, log); view.setUint16(12, count * 2 - 2 ** (log + 1));
  segments.forEach(({ start, end }, index) => {
    view.setUint16(14 + index * 2, end);
    view.setUint16(16 + count * 2 + index * 2, start);
    view.setUint16(16 + count * 4 + index * 2, start === 0xffff ? 1 : (glyphs.get(start) - start) & 0xffff);
  });
  return new Uint8Array(view.buffer);
}

/**
 * @param {number[]} codes - Sorted code points. @param {Map<number, number>} glyphs - Joined mapping.
 * @returns {Uint8Array} The joined character map with Windows BMP and full-repertoire subtables.
 */
function characterMap(codes, glyphs) {
  const groups = [];
  for (const code of codes) {
    const last = groups.at(-1);
    if (last && last.end + 1 === code && last.glyph + code - last.start === glyphs.get(code)) last.end = code;
    else groups.push({ start: code, end: code, glyph: glyphs.get(code) });
  }
  const full = new DataView(new ArrayBuffer(16 + groups.length * 12));
  full.setUint16(0, 12); full.setUint32(4, full.byteLength); full.setUint32(12, groups.length);
  groups.forEach(({ start, end, glyph }, index) => {
    full.setUint32(16 + index * 12, start); full.setUint32(20 + index * 12, end); full.setUint32(24 + index * 12, glyph);
  });
  const bmp = format4(codes.filter(code => code < 0xffff), glyphs);
  const header = new DataView(new ArrayBuffer(20));
  header.setUint16(2, 2);
  header.setUint16(4, 3); header.setUint16(6, 1); header.setUint32(8, 20);
  header.setUint16(12, 3); header.setUint16(14, 10); header.setUint32(16, 20 + bmp.byteLength);
  return concat([new Uint8Array(header.buffer), bmp, new Uint8Array(full.buffer)]);
}

/**
 * @param {Uint8Array[]} parts - Byte arrays in order. @returns {Uint8Array} Their concatenation.
 */
function concat(parts) {
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) { output.set(part, at); at += part.byteLength; }
  return output;
}

/**
 * @param {Uint8Array} data - Table bytes padded to four bytes. @returns {number} The sfnt checksum.
 */
function checksum(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let sum = 0;
  for (let at = 0; at < data.byteLength; at += 4) sum = (sum + view.getUint32(at)) >>> 0;
  return sum;
}

/**
 * @param {Map<string, Uint8Array>} tables - Complete tables. @returns {Uint8Array} A TrueType file.
 */
function writeFont(tables) {
  const tags = [...tables.keys()].sort(), count = tags.length, log = Math.floor(Math.log2(count));
  const header = new DataView(new ArrayBuffer(12 + count * 16));
  header.setUint32(0, 0x00010000); header.setUint16(4, count);
  header.setUint16(6, 16 * 2 ** log); header.setUint16(8, log); header.setUint16(10, count * 16 - 16 * 2 ** log);
  const bodies = [];
  let offset = header.byteLength;
  tags.forEach((tag, index) => {
    const data = tables.get(tag), padded = new Uint8Array(Math.ceil(data.byteLength / 4) * 4);
    padded.set(data);
    const record = 12 + index * 16;
    for (let char = 0; char < 4; char++) header.setUint8(record + char, tag.charCodeAt(char));
    header.setUint32(record + 4, checksum(padded)); header.setUint32(record + 8, offset); header.setUint32(record + 12, data.byteLength);
    bodies.push(padded);
    offset += padded.byteLength;
  });
  const font = concat([new Uint8Array(header.buffer), ...bodies]);
  const head = 12 + tags.indexOf("head") * 16;
  new DataView(font.buffer).setUint32(header.getUint32(head + 8) + 8, (0xb1b0afba - checksum(font)) >>> 0);
  return font;
}

/**
 * @param {DataView} view - Source table. @returns {Uint8Array} A writable copy.
 */
function copyTable(view) {
  return new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength));
}

/**
 * Joins renumbered TrueType chunks of one family into one face.
 *
 * @param {Uint8Array[]} chunks - Decompressed chunks; the first one supplies the naming and global tables.
 * @returns {Uint8Array} A complete TrueType face mapping every code point of the chunks.
 */
export function mergeTrueTypeChunks(chunks) {
  const fonts = chunks.map(readTables), glyphs = [], advances = [], mapping = new Map(), identities = new Map();
  /** @param {number} chunk - Source chunk. @param {number} glyph - Source glyph. @returns {number} Joined identifier. */
  function include(chunk, glyph) {
    const key = chunk * 0x10000 + glyph;
    if (identities.has(key)) return identities.get(key);
    const id = glyphs.length, source = glyphData(fonts[chunk], glyph);
    identities.set(key, id);
    glyphs.push(source);
    advances.push(metrics(fonts[chunk], glyph));
    if (source.byteLength && new DataView(source.buffer, source.byteOffset).getInt16(0) < 0) {
      const copy = source.slice(), view = new DataView(copy.buffer);
      glyphs[id] = copy;
      for (const at of componentOffsets(copy)) view.setUint16(at, include(chunk, view.getUint16(at)));
    }
    return id;
  }
  include(0, 0);
  fonts.forEach((tables, chunk) => {
    for (const [code, glyph] of [...readCharacterMap(tables.get("cmap"))].sort((a, b) => a[0] - b[0]))
      if (!mapping.has(code)) mapping.set(code, include(chunk, glyph));
  });

  const padded = glyphs.map(data => concat([data, new Uint8Array((4 - data.byteLength % 4) % 4)]));
  const loca = new DataView(new ArrayBuffer((glyphs.length + 1) * 4));
  let offset = 0;
  padded.forEach((data, index) => { loca.setUint32(index * 4, offset); offset += data.byteLength; });
  loca.setUint32(glyphs.length * 4, offset);
  const hmtx = new DataView(new ArrayBuffer(glyphs.length * 4));
  advances.forEach(([advance, bearing], index) => { hmtx.setUint16(index * 4, advance); hmtx.setInt16(index * 4 + 2, bearing); });

  const [first] = fonts, head = copyTable(first.get("head")), hhea = copyTable(first.get("hhea"));
  const maxp = copyTable(first.get("maxp")), os2 = copyTable(first.get("OS/2"));
  const headView = new DataView(head.buffer), hheaView = new DataView(hhea.buffer), maxpView = new DataView(maxp.buffer);
  headView.setUint32(8, 0); headView.setInt16(50, 1);
  for (const tables of fonts) {
    const source = tables.get("head"), horizontal = tables.get("hhea"), limits = tables.get("maxp");
    for (const [at, pick] of [[36, Math.min], [38, Math.min], [40, Math.max], [42, Math.max]])
      headView.setInt16(at, pick(headView.getInt16(at), source.getInt16(at)));
    hheaView.setUint16(10, Math.max(hheaView.getUint16(10), horizontal.getUint16(10)));
    for (const [at, pick] of [[12, Math.min], [14, Math.min], [16, Math.max]])
      hheaView.setInt16(at, pick(hheaView.getInt16(at), horizontal.getInt16(at)));
    for (let at = 6; at + 2 <= Math.min(maxp.byteLength, limits.byteLength); at += 2)
      maxpView.setUint16(at, Math.max(maxpView.getUint16(at), limits.getUint16(at)));
  }
  hheaView.setUint16(34, glyphs.length);
  maxpView.setUint16(4, glyphs.length);
  const codes = [...mapping.keys()].sort((a, b) => a - b), os2View = new DataView(os2.buffer);
  os2View.setUint16(64, Math.min(codes[0], 0xffff)); os2View.setUint16(66, Math.min(codes.at(-1), 0xffff));
  const post = copyTable(first.get("post")).slice(0, 32);
  new DataView(post.buffer).setUint32(0, 0x00030000);

  return writeFont(new Map([
    ["cmap", characterMap(codes, mapping)], ["glyf", concat(padded)], ["head", head], ["hhea", hhea],
    ["hmtx", new Uint8Array(hmtx.buffer)], ["loca", new Uint8Array(loca.buffer)], ["maxp", maxp],
    ["name", copyTable(first.get("name"))], ["OS/2", os2], ["post", post]
  ]));
}
