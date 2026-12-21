import { createGenerator } from '@unocss/core';
import { expect, it } from 'vitest';
import { defineQuireKitUnoConfig } from '../../preset/config';
it('publishes modal bounds, captured gestures and accessible mobile targets', async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig()); const { css } = await generator.generate('');
  expect(css).toContain('.qk-image-preview{'); expect(css).toContain('height:100dvh');
  expect(css).toMatch(/\.qk-image-preview\{[^}]*grid-template-columns:repeat\(1,\s*minmax\(0,\s*1fr\)\)/);
  expect(css).toContain('touch-action:none');
  expect(css).toContain('calc(var(--qk-layer-modal) + 2)');
  expect(css).toContain('width:max(100%,44px)');
  expect(css).toContain('background:var(--qk-preview-mask-color)');
  expect(css).toContain('.qk-image-preview__thumbnail[aria-current=true]');
});

it('hides the thumbnail scrollbar while allowing horizontal scrolling', async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig());
  const { css } = await generator.generate('qk-image-preview__thumbnails', { safelist: false, preflights: false });

  expect(css).toContain('overflow-x:auto');
  expect(css).toContain('scrollbar-width:none');
  expect(css).toContain('.qk-image-preview__thumbnails::-webkit-scrollbar{display:none;');
});
