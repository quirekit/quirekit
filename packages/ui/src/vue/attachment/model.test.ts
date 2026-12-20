import { expect, it } from 'vitest';
import { attachmentActions, attachmentMeta, attachmentNameParts, attachmentProgress } from '../../components/attachment/model';

it('retains a short distinguishing ending without editing the filename', () => {
  for (const [name, tail] of [
    ['项目评审_客户修订稿_v2.docx', '_v2.docx'],
    ['项目评审_客户修订稿_v3.docx', '_v3.docx'],
    ['release.notes-v1.2.pdf', '-v1.2.pdf'],
    ['设计说明（2）.pdf', '（2）.pdf'],
    ['ملخص التقرير_v4.pdf', '_v4.pdf'],
    ['budget-2026', '-2026'],
    ['导出记录第2版', '第2版'],
    ['archive.tar.gz', '.tar.gz'],
    ['长文件名👨‍👩‍👧‍👦.png', '.png'],
    ['e\u0301内容.txt', '.txt'],
    ['.env', ''], ['无扩展名', ''], ['a.', ''], ['', '']
  ] as const) {
    const parts = attachmentNameParts(name);
    expect(parts.start + parts.end).toBe(name);
    expect(parts.end, name).toBe(tail);
  }
});

it('only exposes host-authorized intents in executable states, without mutating the item', () => {
  const actions = ['open', 'download', 'retry', 'remove', 'remove'] as const;
  expect(attachmentActions({ id: 'a', name: 'a', actions })).toEqual(['open', 'download', 'remove']);
  expect(attachmentActions({ id: 'a', name: 'a', actions, state: 'uploading' })).toEqual(['remove']);
  for (const state of ['failed', 'unavailable'] as const) {
    expect(attachmentActions({ id: 'a', name: 'a', actions, state })).toEqual(['retry', 'remove']);
  }
  expect(attachmentActions({ id: 'a', name: 'a' })).toEqual([]);
  expect(actions).toHaveLength(5);
});

it('does not invent file sizes or upload progress, and clamps only presentation values', () => {
  expect(attachmentProgress(undefined)).toBeNull();
  expect(attachmentProgress(NaN)).toBeNull();
  expect(attachmentProgress(Infinity)).toBeNull();
  expect(attachmentProgress(-3)).toBe(0);
  expect(attachmentProgress(140)).toBe(100);
  expect(attachmentMeta({ id: 'a', name: 'plan.pdf', size: 2048 })).toBe('PDF · 2 KB');
  expect(attachmentMeta({ id: 'a', name: 'file', size: -2 })).toBe('');
  expect(attachmentMeta({ id: 'a', name: 'file', size: 0 })).toBe('0 B');
});
