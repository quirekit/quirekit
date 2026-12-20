import { expect, it } from 'vitest';
import { paragraphNumberLabels, renderSlideToSvg } from '../../preview/src/index.ts';
import {
  addContentSlide, createPresentation, getParagraphBullet, getParagraphPropertiesEffective,
  getSlideShapes, getSlides, getSlideXmlString, loadPresentation, savePresentation,
  setParagraphBullet, setShapeBulletStyle, setShapeText,
} from '@quirekit/office-kit-pptx';

it('keeps the same list base across consecutive paragraphs and preserves it through replacement, save and read', async () => {
  const deck = createPresentation();
  addContentSlide(deck, { title: 'Title', body: 'Body' });
  const slide = getSlides(deck)[0]!;
  const body = getSlideShapes(slide)[1]!;
  const restart = { autoNum: 'ea1ChsPeriod', startAt: 9 };
  setShapeText(body, 'A\nB\nC', { bullets: restart });
  expect(getSlideXmlString(slide).match(/startAt="9"/g)).toHaveLength(3);
  setShapeText(body, 'D\nE\nF');
  expect(getSlideXmlString(slide).match(/startAt="9"/g)).toHaveLength(3);
  setShapeBulletStyle(body, restart);
  setShapeText(body, '\nExtra', { range: { start: 1, end: 1 } });
  expect(getSlideXmlString(slide).match(/startAt="9"/g)).toHaveLength(4);
  setParagraphBullet(body, 2, { autoNum: 'arabicPeriod', startAt: 1 });
  const reopened = await loadPresentation(await savePresentation(deck));
  const page = getSlides(reopened)[0]!;
  const shape = getSlideShapes(page)[1]!;
  expect(getParagraphBullet(shape, 0)).toEqual(restart);
  expect(getParagraphPropertiesEffective(reopened, shape, 0).bullet).toEqual(restart);
  expect(getParagraphBullet(shape, 1)).toEqual(restart);
  expect(getParagraphBullet(shape, 2)).toEqual({ autoNum: 'arabicPeriod', startAt: 1 });
  const svg = renderSlideToSvg(reopened, page);
  expect(svg).toContain('九.');
  expect(svg).toContain('十.');
  const original = getSlideXmlString(page);
  for (const startAt of [0, 32768, 1.5, NaN]) {
    expect(() => setShapeText(shape, 'Bad', { bullets: { ...restart, startAt } })).toThrow(/startAt/);
    expect(getSlideXmlString(page)).toBe(original);
  }
});

it('continues the parent level and resets only on explicit restarts', () => {
  /** @param autoNum - Scheme. @param startAt - Explicit start. @param level - Nesting. @returns One paragraph. */
  const item = (autoNum: string, startAt?: number, level = 0) => ({ bulletStyle: { autoNum, ...(startAt !== undefined && { startAt }) }, level });
  expect(paragraphNumberLabels([
    item('ea1ChsPeriod', 10), item('circleNumDbPlain', 20, 1), item('circleNumDbPlain', 20, 1),
    item('ea1ChsPeriod', 10), item('ea1ChsPeriod', 1), item('ea1ChsPlain', 101), item('ea1ChtPlain', 10030),
    item('circleNumWdBlackPlain', 11), item('circleNumWdWhitePlain', 50), item('circleNumWdWhitePlain', 50),
    item('arabicDbPeriod', 23), item('ea1ChsPlain', 32767),
  ])).toEqual(['十.', '⑳', '㉑', '十一.', '一.', '一百零一', '一萬零三十', '⓫', '㊿', '(51)', '２３．', '三万二千七百六十七']);
});
