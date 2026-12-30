import { expect, it } from 'vitest';
import { resolveQuireKitFileIdentity } from './resolve';

it.each([
  ['报告.DOCX', 'document'], ['预算.xlsx', 'spreadsheet'], ['统计.csv', 'spreadsheet'], ['计划.pptx', 'presentation'], ['审批.pdf', 'pdf'],
  ['录屏.mp4', 'video'], ['会议.MOV', 'video'], ['语音.flac', 'audio'], ['photo.avif', 'image'], ['备份.tar.gz', 'archive'],
  ['App.vue', 'code'], ['a.html', 'web'], ['readme.md', 'markdown'], ['记录.txt', 'text'], ['font.woff2', 'font'], ['界面.fig', 'design'], ['未知.xyz', 'file'], ['README', 'file']
])('classifies %s without a native File dependency', (name, kind) => {
  expect(resolveQuireKitFileIdentity({ name }).kind).toBe(kind);
});
it('uses explicit kind, then filename, then MIME, without interpreting markup', () => {
  expect(resolveQuireKitFileIdentity({ name: 'report.pdf', kind: 'document' })).toEqual({ kind: 'document', badge: 'W' });
  expect(resolveQuireKitFileIdentity({ name: 'report.docx', mediaType: 'application/octet-stream' }).kind).toBe('document');
  expect(resolveQuireKitFileIdentity({ mediaType: 'video/mp4; codecs=avc1' }).kind).toBe('video');
  expect(resolveQuireKitFileIdentity({ mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }).kind).toBe('spreadsheet');
  expect(resolveQuireKitFileIdentity({ name: '<script>oops</script>' })).toEqual({ kind: 'file', badge: 'FILE' });
});

it('resolves OFD from its extension or media type while preserving explicit and filename overrides', () => {
  const ofd = { kind: 'ofd', badge: 'OFD' };
  expect(resolveQuireKitFileIdentity({ name: '公文.OFD', mediaType: 'application/zip' })).toEqual(ofd);
  expect(resolveQuireKitFileIdentity({ name: '公文.pdf', kind: 'ofd' })).toEqual(ofd);
  expect(resolveQuireKitFileIdentity({ mediaType: 'application/ofd' })).toEqual(ofd);
  expect(resolveQuireKitFileIdentity({ name: '公文.bin', mediaType: 'Application/Vnd.Ofd; version=1' })).toEqual(ofd);
  expect(resolveQuireKitFileIdentity({ name: '公文', mediaType: 'application/vnd.china-ofd' })).toEqual(ofd);
  expect(resolveQuireKitFileIdentity({ name: '合同.pdf', mediaType: 'application/ofd' }).kind).toBe('pdf');
  expect(resolveQuireKitFileIdentity({ mediaType: 'application/x-quirekit-ofd-table+json' }).kind).toBe('code');
});

it('draws a mark for editors whose files have no familiar letters', () => {
  for (const kind of ['block-document', 'mind-map', 'whiteboard'] as const) {
    const identity = resolveQuireKitFileIdentity({ kind });
    expect(identity.kind).toBe(kind);
    expect(identity.badge).toBe('');
    expect(identity.mark?.fill ?? identity.mark?.stroke).toBeTruthy();
  }
  expect(resolveQuireKitFileIdentity({ name: '规划.xmind' }).kind).toBe('mind-map');
  expect(resolveQuireKitFileIdentity({ name: '草图.excalidraw' }).kind).toBe('whiteboard');
  expect(resolveQuireKitFileIdentity({ name: '合同.docx' }).mark).toBeUndefined();
});
