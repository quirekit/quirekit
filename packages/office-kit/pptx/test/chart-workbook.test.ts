import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { expect, it } from 'vitest';
import { addBlankSlide, addSlideChart, createPresentation, getSlideCharts, getSlides, inches,
  loadPresentation, savePresentation, setChartData, setChartSpec } from '../src/api/index.ts';
import { INTERNAL_PACKAGE } from '../src/api/_internal-symbols.ts';
import { partName } from '../src/internal/opc/index.ts';

const book = partName('/ppt/embeddings/Microsoft_Excel_Worksheet1.xlsx');
const plot = partName('/ppt/charts/chart1.xml');
const sheet = 'xl/worksheets/costs.xml';
const series = [{name: 'Sales', values: [3, 8]}];

/**
 * The graph draws from the second sheet. A styled input sits beside a
 * calculated value and an unrelated formula beyond the chart range.
 * @param transform - Additional constraints on the original cells.
 * @returns Native parts and an open chart.
 */
function sample(transform: (xml: string) => string = xml => xml) {
  const deck = createPresentation();
  const slide = addBlankSlide(deck);
  addSlideChart(slide, {x: inches(0), y: inches(0), w: inches(6), h: inches(3),
    spec: {kind: 'column', categories: ['A','B'], series}});
  const pkg = deck[INTERNAL_PACKAGE];
  const chart = pkg.getPart(plot)!;
  const workbook = pkg.getPart(book)!;
  const entries = unzipSync(workbook.data);
  /** @param name - Original part. @param end - Closing tag. @param item - Additional sibling. */
  const rewrite = (name: string, end: string, item: string) => {
    entries[name] = strToU8(strFromU8(entries[name]!).replace(end, item + end));
  };
  rewrite('xl/workbook.xml', '</sheets>', '<sheet name="O&apos;Brien Q1" sheetId="2" r:id="rId8"/>');
  rewrite('xl/_rels/workbook.xml.rels', '</Relationships>',
    '<Relationship Id="rId8" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/costs.xml"/>');
  rewrite('[Content_Types].xml', '</Types>',
    '<Override PartName="/xl/worksheets/costs.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  entries[sheet] = strToU8(transform('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<dimension ref="D3:G5"/><sheetData><row r="3"><c r="E3" t="inlineStr"><is><t>Sales</t></is></c></row>' +
    '<row r="4"><c r="D4" t="inlineStr"><is><t>A</t></is></c><c r="E4" s="1"><v>3</v></c>' +
    '<c r="G4"><f>E4+1</f><v>4</v></c></row>' +
    '<row r="5"><c r="D5" t="inlineStr"><is><t>B</t></is></c><c r="E5"><f>4*2</f><v>8</v></c></row>' +
    '</sheetData></worksheet>'));
  rewrite('[Content_Types].xml','</Types>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>');
  rewrite('xl/_rels/workbook.xml.rels','</Relationships>',
    '<Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>');
  entries['xl/styles.xml'] = strToU8('<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cellXfs count="2"><xf/><xf numFmtId="2"/></cellXfs></styleSheet>');
  workbook.data = zipSync(entries);
  chart.data = strToU8(strFromU8(chart.data).replaceAll('Sheet1!', "'O''Brien Q1'!")
    .replace(/\$([AB])\$(\d+)/g, (_, col, row) => '$' + (col === 'A' ? 'D' : 'E') + '$' + (Number(row)+2)));
  return {deck, chart, workbook, entries, handle: getSlideCharts(slide)[0]!};
}

it('keeps named offset references, other sheets, styles and untouched formulas across data and type edits', async () => {
  const {deck, entries, handle} = sample();
  setChartData(handle, {series: [{name:'Net',values:[42,8]}]});
  const copy = await loadPresentation(await savePresentation(deck));
  setChartData(getSlideCharts(getSlides(copy)[0]!)[0]!, {kind:'line'});
  const pkg = copy[INTERNAL_PACKAGE];
  const files = unzipSync(pkg.getPart(book)!.data);
  expect(strFromU8(pkg.getPart(plot)!.data)).toMatch(/Brien Q1.*?!\$E\$4:\$E\$5/);
  for (const [name, bytes] of Object.entries(entries)) if (name !== sheet) expect(files[name]).toEqual(bytes);
  const xml = strFromU8(files[sheet]!);
  expect(xml).toContain('<c r="E4" s="1"><v>42</v></c>');
  expect(xml).toContain('<t>Net</t>');
  expect(xml).toContain('<f>4*2</f>');
  expect(xml).toContain('<f>E4+1</f>');
});

it.each(['formula','merged','protected','occupied','broken','unsupported','array'])('refuses %s edits without committing either part', reason => {
  const {handle, chart, workbook} = sample(xml => {
    if (reason === 'merged') return xml.replace('</worksheet>', '<mergeCells><mergeCell ref="D4:E4"/></mergeCells></worksheet>');
    if (reason === 'protected') return xml.replace('</worksheet>', '<sheetProtection sheet="1"/></worksheet>');
    if (reason === 'array') return xml.replace('<f>E4+1', '<f t="array" ref="E4:G4">E4+1');
    if (reason === 'occupied') return xml.replace('</sheetData>', '<row r="6"><c r="E6"><v>99</v></c></row></sheetData>');
    return xml;
  });
  if (reason === 'broken') workbook.data = strToU8('invalid');
  if (reason === 'unsupported') chart.data = strToU8(strFromU8(chart.data).replace('$E$4:$E$5', 'Table1[Amount]'));
  const before = [chart.data.slice(),workbook.data.slice()];
  const grow = reason === 'occupied';
  const data = {categories: grow ? ['A','B','C'] : ['A','B'], series:[{name:'Net',values:grow ? [42,8,1] : [42,reason === 'formula' ? 9 : 8]}]};
  expect(() => setChartData(handle, data)).toThrow();
  expect(() => setChartSpec(handle, {kind:'line', ...data})).toThrow();
  expect([chart.data,workbook.data]).toEqual(before);
});

it.each(['5','7'])('writes the original early 2006/%s workbook namespace and no new default namespace', revision => {
  const {workbook,entries,handle} = sample();
  const early = 'spreadsheetml/2006/' + revision + '/main';
  for (const file of ['xl/workbook.xml',sheet,'xl/worksheets/sheet1.xml']) {
    entries[file] = strToU8(strFromU8(entries[file]!).replace('spreadsheetml/2006/main',early));
  }
  workbook.data = zipSync(entries);
  setChartData(handle,{categories:['A','B','C'],series:[{name:'Sales',values:[21,8,1]}]});
  const xml = strFromU8(unzipSync(workbook.data)[sheet]!);
  expect(xml).toContain(early);
  expect(xml).not.toContain('spreadsheetml/2006/main');
  expect(xml).toContain('<dimension ref="D3:G6"/>');
  expect(xml).toContain('<c r="E6"><v>1</v></c>');
});

it('keeps the entire embedded workbook byte-identical for a data-neutral change of plot', () => {
  const {workbook,handle} = sample();
  const before = workbook.data.slice();
  setChartSpec(handle,{kind:'line',categories:['A','B'],series});
  expect(workbook.data).toEqual(before);
});

it('does not steal a non-target column when a new series is inserted', () => {
  const {workbook,chart,handle} = sample(xml => xml.replace('<c r="G4">','<c r="F4" t="s"><v>0</v></c><c r="G4">'));
  const before = [chart.data.slice(),workbook.data.slice()];
  expect(() => setChartData(handle, {series:[{...series[0]!,sourceIndex:0},{name:'New',values:[4,5],sourceIndex:null}]}))
    .toThrow(/unrelated/);
  expect([chart.data,workbook.data]).toEqual(before);
});
