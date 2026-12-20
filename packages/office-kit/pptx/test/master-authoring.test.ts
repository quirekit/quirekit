import { it, expect } from 'vitest';
import {
  createPresentation, getSlideMasterPartNames, getSlideMasterLayouts, addSlide, getSlideMasterPartName,
  savePresentation, loadPresentation, getSlides, getSlideMasterPlaceholders,
  editMasterDecoration, getMasterDecorations, getMasterTextStyles, setMasterTextStyle,
  addContentSlide, getSlideShapes, getShapeRunFormatEffective, setShapeTextFormat,
  importSlideMaster, getPresentationTheme, setPresentationTheme, getSlideMasterShapes, getShapeText,
} from '@quirekit/office-kit-pptx';

const bounds = { x: 10000, y: 25000, w: 1450000, h: 500000 };

it('authors master decorations and text levels while protecting placeholder ids and unrelated levels', async () => {
  const deck = createPresentation(), master = getSlideMasterPartNames(deck)[0]!;
  const slots = getSlideMasterPlaceholders(deck, master);
  const id = editMasterDecoration(deck, master, { op: 'add', kind: 'rect', bounds, text: 'West', fill: '#AA1200' });
  editMasterDecoration(deck, master, { op: 'update', id, text: 'Central', bounds: { ...bounds, y: 70000 } });
  const before = getMasterTextStyles(deck, master).filter(style => style.level !== 2);
  setMasterTextStyle(deck, master, { role: 'body', level: 2, font: 'Georgia', size: 27, bold: true, color: '#234567' });
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getMasterDecorations(copy, master)).toMatchObject([{ id, text: 'Central', fill: '#AA1200', color: '#FFFFFF', size: 12, bounds: { y: 70000 } }]);
  expect(getSlideMasterPlaceholders(copy, master)).toEqual(slots);
  expect(getMasterTextStyles(copy, master).filter(style => style.level !== 2)).toEqual(before);
  expect(getMasterTextStyles(copy, master)).toContainEqual(expect.objectContaining({
    role: 'body', level: 2, font: 'Georgia', size: 27, bold: true, color: '#234567'
  }));
  const bytes = await savePresentation(copy);
  expect(() => editMasterDecoration(copy, master, { op: 'update', id, text: 'Changed', fill: 'wrong' })).toThrow();
  expect(() => editMasterDecoration(copy, master, { op: 'remove', id: 1 })).toThrow();
  expect(() => setMasterTextStyle(copy, master, { role: 'body', level: 10, size: 30 })).toThrow();
  expect(await savePresentation(copy)).toEqual(bytes);
  editMasterDecoration(copy, master, { op: 'remove', id });
  expect(getMasterDecorations(copy, master)).toHaveLength(0);
});

it('imports an independent design without bringing source slides or changing the destination theme', async () => {
  const deck = createPresentation(), source = createPresentation();
  const master = getSlideMasterPartNames(source)[0]!;
  addSlide(source, { layout: getSlideMasterLayouts(source, master)[0]! });
  const before = getPresentationTheme(deck);
  setPresentationTheme(source, { accent1: '#CC0011' });
  editMasterDecoration(source, master, { op: 'add', kind: 'text', text: 'West', bounds });
  const added = importSlideMaster(deck, source, master);
  expect(getSlides(deck)).toHaveLength(0);
  const layout = getSlideMasterLayouts(deck, added)[0]!;
  addSlide(deck, { layout });
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getSlideMasterPartName(getSlides(copy)[0]!)).toBe(added);
  expect(getSlideMasterShapes(copy, getSlideMasterLayouts(copy, added)[0]!).map(getShapeText)).toContain('West');
  expect(getPresentationTheme(copy)).toEqual(before);
  expect(getPresentationTheme(copy, added)?.accent1).toBe('#CC0011');
  expect(getSlideMasterPartNames(copy)).toHaveLength(2);
});

it('inherits master text styles without flattening an explicit run override', async () => {
  const deck = createPresentation(), master = getSlideMasterPartNames(deck)[0]!;
  addContentSlide(deck, { title: 'New title', body: 'Local text' });
  setMasterTextStyle(deck, master, { role: 'title', level: 1, size: 37, font: 'Georgia', color: '#124467' });
  setMasterTextStyle(deck, master, { role: 'body', level: 1, size: 24 });
  const [title, body] = getSlideShapes(getSlides(deck)[0]!);
  setShapeTextFormat(body!, { size: 19 });
  expect(getShapeRunFormatEffective(deck, title!, 0, 0)).toMatchObject({ size: 37, color: '#124467', font: 'Georgia' });
  const copy = await loadPresentation(await savePresentation(deck));
  expect(getShapeRunFormatEffective(copy, getSlideShapes(getSlides(copy)[0]!)[1]!, 0, 0).size).toBe(19);
});

it('copies a master picture and rejects shape-only changes on that picture without partial edits', async () => {
  const source = createPresentation(), deck = createPresentation();
  const master = getSlideMasterPartNames(source)[0]!;
  const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
  editMasterDecoration(source, master, { op: 'image', bounds, bytes, name: 'Logo' });
  const part = importSlideMaster(deck, source, master);
  const saved = await savePresentation(deck), copy = await loadPresentation(saved);
  const picture = getMasterDecorations(copy, part)[0]!;
  expect(picture).toMatchObject({ name: 'Logo', kind: 'picture' });
  expect(() => editMasterDecoration(copy, part, { op: 'update', id: picture.id, name: 'New', text: 'No' })).toThrow();
  expect(getMasterDecorations(copy, part)[0]?.name).toBe('Logo');
});
