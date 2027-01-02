import type { StaticShortcut } from '@unocss/core';
import { composerShortcuts, composerStaticCss } from './composer';
import { messageShortcuts, messageStaticCss } from './message';
import { partShortcuts } from './part';
import { processShortcuts, processStaticCss } from './process';
import { actionShortcuts, actionStaticCss } from './actions';
import { decisionStaticCss } from './decision';

/** Chat composition owns reading rhythm and the shared composer field boundary. */
export const chatShortcuts: StaticShortcut[] = [
  ['qk-chat-message-list', 'relative grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] min-h-0 min-w-0 font-qk-product text-qk-body leading-qk-body text-qk-text-primary', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__area', 'h-full min-h-0', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__viewport', '[overflow-anchor:none] overscroll-contain', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__content', 'box-border min-w-0 w-full mx-auto p-qk-surface [max-width:calc(var(--qk-chat-content-width,48rem)+2*var(--qk-space-surface))]', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__list', 'grid min-w-0 gap-qk-group', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__item', 'min-w-0', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__history', 'flex justify-center pb-qk-surface', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__empty', 'flex min-h-40 items-center justify-center', { layer: 'qk-recipes' }],
  ['qk-chat-message-list__latest', 'mx-auto my-qk-inline flex w-fit rounded-qk-pill bg-qk-surface-raised shadow-qk-raised [&>.qk-icon-button]:border-qk-border-subtle', { layer: 'qk-recipes' }],
  ...messageShortcuts,
  ...partShortcuts,
  ...processShortcuts,
  ...actionShortcuts,
  ...composerShortcuts
];

/** Standalone CSS and token discovery use the same public anatomy. */
export const chatRecipeCatalog = Object.freeze(chatShortcuts.map(shortcut => shortcut[0]));

// Keep turns farther apart than the parts of a reply on narrow screens.
const readingCss = `
/* Only fill-height lists require a definite parent. Preserve intrinsic sizing for content-height lists. */
.qk-chat-message-list[data-fill] { container: qk-chat-list / size; }
@container qk-chat-list (max-height: 12rem) {
  /* Keep a stable lane even while following, so showing the jump button never rewraps a reply. */
  .qk-chat-message-list .qk-chat-message-list__content {
    padding-inline-end: calc(var(--qk-control-touch-target) + var(--qk-space-surface-compact));
  }
  .qk-chat-message-list .qk-chat-message-list__latest {
    position: absolute;
    inset: auto var(--qk-space-surface-compact) var(--qk-space-surface-compact) auto;
    margin: 0;
  }
}
@media (max-width: 40rem) {
  .qk-chat-message-list .qk-chat-message-list__list { row-gap: var(--qk-space-surface); }
}`;

// Expand the touch target without covering more of the message under the floating button.
const latestTouchCss = `
@media (pointer: coarse) {
  .qk-chat-message-list__latest > .qk-icon-button::after {
    content: "";
    position: absolute;
    inset: 50% auto auto 50%;
    width: max(100%, var(--qk-control-touch-target));
    height: max(100%, var(--qk-control-touch-target));
    transform: translate(-50%, -50%);
  }
}`;

/** Logical alignment and soft message surfaces do not depend on business roles. */
export const chatStaticCss = `${messageStaticCss}${processStaticCss}${actionStaticCss}${composerStaticCss}${decisionStaticCss}${readingCss}${latestTouchCss}`;
