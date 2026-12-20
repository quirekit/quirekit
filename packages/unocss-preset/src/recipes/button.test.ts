import { createGenerator } from '@unocss/core';
import { expect, it } from 'vitest';
import { defineQuireKitUnoConfig } from '../preset/config';

it('keeps the five touch faces independent of the reserved tap area', async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig());
  const { css } = await generator.generate('');
  for (const [size, height] of Object.entries({ xs: 'dense', sm: 'regular', md: 'comfortable', lg: 'large', xl: 'touch-target' })) {
    expect(css).toContain(`.qk-button--${size} { --qk-button-face: var(--qk-control-${height})`);
  }
  expect(css).toContain('.qk-button-content:focus-visible');
  expect(css).toMatch(/\.qk-button-content:focus-visible\{[^}]*outline-offset:-2px/);
  expect(css).toContain('margin-block: var(--qk-button-hit-gap)');
  expect(css).toContain('block-size: var(--qk-control-touch-target)');
});

it('applies the shared Button radius contract to every IconButton size', async () => {
  const generator = await createGenerator(defineQuireKitUnoConfig());
  const { css } = await generator.generate('');
  for (const size of ['xs', 'sm', 'md', 'lg', 'xl']) {
    const rule = css.match(new RegExp(`\\.qk-icon-button--${size}\\{([^}]*)\\}`))?.[1];
    expect(rule).toContain(`border-radius:var(--qk-button-${size}-radius)`);
  }
  expect(css).toMatch(/\.qk-icon-button--circle\.qk-icon-button\{[^}]*border-radius:var\(--qk-radius-pill\)/);
});
