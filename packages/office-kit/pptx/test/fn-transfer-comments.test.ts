import { expect, it } from 'vitest';
import {
  addContentSlide,
  getSlideShapes,
  getSlidePartName,
  getSlideText,
  getSlideIndex,
  getSlideMasterCount,
  setShapeClickAction,
  getShapeClickAction,
  mergePresentations,
  createPresentation,
  addBlankSlide,
  addSlideComment,
  getSlideComments,
  getCommentParent,
  getCommentText,
  getCommentAuthor,
  getCommentStatus,
  setCommentStatus,
  importSlide,
  getSlides,
  savePresentation,
  loadPresentation,
} from '../src/api/index.ts';

it('remaps authors and replies across decks without changing target comments', async () => {
  const source = createPresentation();
  const first = addBlankSlide(source);
  const target = createPresentation();
  const keep = addBlankSlide(target);
  addSlideComment(keep, { author: { name: '目的' }, text: '原有' });
  const old = addSlideComment(first, { author: { name: '源甲' }, text: '旧' });
  addSlideComment(first, { author: { name: '源乙' }, text: '旧回复', replyTo: old });
  const thread = addSlideComment(first, { modern: true, author: { name: '源丙' }, text: '新' });
  addSlideComment(first, { author: { name: '源丁' }, text: '新回复', replyTo: thread });
  setCommentStatus(thread, 'resolved');
  importSlide(target, first);
  const [prior, copied] = getSlides(await loadPresentation(await savePresentation(target)));
  const rows = getSlideComments(copied!);
  expect(rows.map((c) => getCommentAuthor(c).name)).toEqual(['源甲', '源乙', '源丙', '源丁']);
  expect(getCommentParent(rows[1]!)).toBe(rows[0]);
  expect(getCommentParent(rows[3]!)).toBe(rows[2]);
  expect(getCommentStatus(rows[2]!)).toBe('resolved');
  expect(getCommentAuthor(getSlideComments(prior!)[0]!).name).toBe('目的');
  expect(getSlideComments(first).map(getCommentText)).toEqual(['旧', '旧回复', '新', '新回复']);
});

it('copies a subset as a single graph with one master and no implicit extra slide', async () => {
  const source = createPresentation();
  const first = addContentSlide(source, { title: '第一', body: '概况' });
  addBlankSlide(source);
  const last = addContentSlide(source, { title: '末页', body: '数据' });
  const target = createPresentation();
  addBlankSlide(target);
  const masters = getSlideMasterCount(target);
  setShapeClickAction(getSlideShapes(first)[0]!, { kind: 'slide', slide: last });
  expect(() => importSlide(target, first)).toThrow(/linked slide/u);
  expect(getSlides(target)).toHaveLength(1);
  mergePresentations(target, source, undefined, [last, first]);
  const result = await loadPresentation(await savePresentation(target));
  const pages = getSlides(result);
  expect(pages).toHaveLength(3);
  expect(getSlideMasterCount(result)).toBe(masters + 1);
  const link = getShapeClickAction(getSlideShapes(pages[2]!)[0]!);
  if (link?.kind !== 'slide') throw new Error('Missing page link');
  expect(getSlideIndex(result, link.slide)).toBe(1);
  expect(getSlidePartName(link.slide)).toBe(getSlidePartName(pages[1]!));
  expect(getSlideText(link.slide)).toContain('末页');
});
