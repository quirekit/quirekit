import { afterEach, expect, it } from 'vitest';
import { EditorState } from '@quirekit/cm-state';
import { EditorView, layer } from '../src';

let view: EditorView | undefined;
afterEach(() => { view?.destroy(); view?.dom.remove(); view = undefined; });

/** @returns After the view's pending measure cycle has run. */
const frame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));

it('remeasures layer markers when a scroller inside the content scrolls', async () => {
  let measured = 0;
  const counting = layer({ above: true, markers: () => { measured++; return []; }, update: () => false });
  view = new EditorView({ state: EditorState.create({ doc: 'wide table', extensions: counting }) });
  document.body.append(view.dom);
  await frame();
  const before = measured;
  const inner = view.contentDOM.querySelector('.cm-line') as HTMLElement;
  inner.dispatchEvent(new Event('scroll'));
  await frame();
  expect(measured).toBeGreaterThan(before);
  const after = measured;
  view.contentDOM.dispatchEvent(new Event('scroll'));
  await frame();
  expect(measured).toBe(after);
});
