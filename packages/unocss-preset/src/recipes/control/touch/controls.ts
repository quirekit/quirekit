import { touchButtonCss } from "./buttons";
import { touchFieldCss, touchSizeCss } from "./fields";
import { touchTriggerCss } from "./triggers";

/** Narrow layouts retain stable geometry when inspection or a mouse changes the primary pointer. */
export const touchControlCss = `
/* Native tap feedback can outlive a dismissed popup. Apply this to the portalled
   rows too, regardless of the primary pointer on a tablet with a keyboard. */
:where(
  .qk-clipboard__trigger, .qk-color-picker__trigger, .qk-file-upload__trigger,
  .qk-select__trigger, .qk-select__item, .qk-combobox__control, .qk-combobox__item,
  .qk-listbox__item, .qk-menu__item, .qk-command-list__item, .qk-candidate-list__item,
  .qk-action-menu__item, .qk-action-sheet__action, .qk-action-sheet__cancel,
  .qk-choice-picker__item, .qk-preset-gallery__item, .qk-time-picker__option,
  .qk-tabs__trigger, .qk-segmented__item, .qk-radio-group__item,
  .qk-pagination__trigger, .qk-pagination__item
) { -webkit-tap-highlight-color: transparent; }
.qk-clipboard__trigger:enabled:active { background-color: var(--qk-color-surface-pressed); }
/* Dedicated picker sheets keep their large targets. Docking a form does not change its button size. */
.qk-drawer__content--bottom :is(.qk-action-directory__search,.qk-choice-picker__search) .qk-input,
.qk-drawer__content--bottom :is(.qk-choice-picker__actions,.qk-preset-picker__actions,.qk-picker__sheet-body) .qk-button,
.qk-picker__sheet-body .qk-time-picker__option {
  min-height: var(--qk-control-touch-target);
}
.qk-input-number__stepper-button > :is([data-icon-name=plus],[data-icon-name=minus]) { display: none; }
.qk-pagination__jumper .qk-input { --qk-field-inset: var(--qk-space-inline); }
@media (pointer: coarse), (max-width: 40rem) {
  :is(.qk-dialog__content,.qk-drawer__content) > :is(.qk-dialog__footer,.qk-drawer__footer) {
    --qk-footer-action-min: var(--qk-control-touch-target);
    gap: calc(var(--qk-space-surface) / 2);
  }
  /* Keep the row target stable as a description wraps. Its extra line needs no second gutter. */
  :is(.qk-accordion__trigger,.qk-collapsible__trigger:not(.qk-collapsible__trigger--plain),
      .qk-tree-view__branch-control,.qk-tree-view__item,.qk-steps__trigger,
      .qk-navigation-menu__link[href],.qk-candidate-list__item,
      .qk-comment-thread__target,.qk-comment-thread__quote,.qk-anchor__link,
      .qk-breadcrumb__link,.qk-breadcrumb__separator,.qk-diff-viewer__hunk-toggle,
      .qk-diff-viewer__reveal):not([hidden]) {
    min-height: var(--qk-control-touch-target);
  }
  .qk-anchor__item > .qk-anchor__link { display: flex; align-items: center; }
  .qk-candidate-list > .qk-candidate-list__item { padding-inline: var(--qk-space-surface-compact); }
  /* Keep the full tap target on the trailing side of the inline glyph. */
  .qk-editable__row .qk-editable__action[data-part="edit-trigger"] {
    justify-items: start;
    padding-inline-start: var(--qk-space-inline);
    border-radius: 0;
  }
  .qk-editable__row .qk-editable__area {
    position: relative;
    padding-block: calc((var(--qk-control-touch-target) - var(--qk-control-comfortable)) / 2);
  }
  .qk-editable__area .qk-editable__preview::after {
    position: absolute;
    inset: 0;
    content: "";
  }
  .qk-editable__area :is(.qk-editable__preview,.qk-editable__input) {
    padding-inline: var(--qk-space-surface-compact);
    font-size: max(1rem,var(--qk-type-body-font-size));
    height: var(--qk-control-comfortable);
    line-height: calc(var(--qk-control-comfortable) - 2 * var(--qk-border-width-default));
  }
  :is(.qk-breadcrumb__item,.qk-comment-thread__actions) .qk-icon-button {
    min-width: var(--qk-control-touch-target);
    min-height: var(--qk-control-touch-target);
  }
  .qk-listbox__content--list:not(.qk-choice-picker__list) :is(.qk-listbox__item,.qk-listbox__group-label) {
    padding-inline: var(--qk-space-surface-compact);
  }
  .qk-listbox__content--list .qk-listbox__item {
    padding-block: var(--qk-space-inline);
  }
  .qk-hierarchy-picker__control[data-clearable] .qk-hierarchy-picker__value {
    padding-inline-end: var(--qk-control-touch-target);
  }
  .qk-tree-view__tree {
    --qk-tree-disclosure: var(--qk-control-touch-target);
    --qk-tree-step-min: calc(var(--qk-tree-disclosure) / 2 + var(--qk-space-inline));
  }
  .qk-tree-view__tree :is(.qk-tree-view__branch-trigger,.qk-tree-view__item-spacer) {
    width: var(--qk-tree-disclosure);
  }
  .qk-slider__control[data-orientation=horizontal]:not(.qk-toolbar *) {
    min-height: var(--qk-control-touch-target);
  }
  .qk-slider__control[data-orientation=vertical]:not(.qk-toolbar *) {
    min-width: var(--qk-control-touch-target);
  }
  .qk-tree-view__branch-control > .qk-tree-view__branch-trigger {
    height: calc(var(--qk-control-touch-target) - 2 * var(--qk-border-width-default));
  }
  /* Seven columns share the available width. The selected mark stays smaller than the cell. */
  .qk-calendar:is(.qk-calendar--compact,.qk-calendar--comfortable) {
    --qk-calendar-cell-size: var(--qk-control-touch-target);
    --qk-calendar-mark-size: var(--qk-control-regular);
  }
  .qk-calendar .qk-calendar__view { grid-template-columns: minmax(0,1fr); }
  .qk-calendar .qk-calendar__weekday { height: var(--qk-control-default); }
  .qk-calendar .qk-calendar__day, .qk-calendar .qk-calendar__periods { max-width: 100%; }
  .qk-icon-button[data-scope="menu"][data-part="trigger"]:not(.qk-toolbar *,.qk-table *),
  :is(.qk-code-block__toggle,.qk-editable__action):not([hidden]),
  .qk-button:not(.qk-icon-button,.qk-button--link,.qk-toolbar *,.qk-table *,.qk-media-player *,.qk-tag *),
  .qk-control-group.qk-control-group--horizontal > .qk-button.qk-icon-button:not([hidden]),
  .qk-control-group > .qk-button:not([hidden]),
  .qk-prose-container__header .qk-icon-button,
  .qk-preset-gallery__actions .qk-icon-button {
    min-width: var(--qk-control-touch-target);
    min-height: var(--qk-control-touch-target);
  }
  .qk-pagination__jumper .qk-input:not(.qk-toolbar *) {
    min-width: var(--qk-control-touch-target);
    --qk-field-inset: var(--qk-space-inline);
    font-size: max(1rem,var(--qk-type-body-font-size));
  }
  .qk-tags-input__item-preview:has(.qk-tags-input__delete) {
    padding-inline-end: 0;
    gap: 0;
  }
  .qk-tags-input__item-preview .qk-tags-input__delete {
    width: var(--qk-control-regular);
    height: min(var(--qk-control-regular), max(var(--qk-control-compact),var(--qk-tags-input-item-height)));
  }
  .qk-pin-input .qk-pin-input__input {
    flex-shrink: 1;
    width: var(--qk-control-touch-target);
    min-width: var(--qk-control-regular);
    height: var(--qk-control-touch-target);
    font-size: max(1rem,var(--qk-type-body-font-size));
  }
  /* The gallery observes rendered columns for keyboard navigation. Change the grid, not individual cells. */
  :is(.qk-emoji-picker,.qk-preset-gallery--icons) .qk-preset-gallery__grid { --qk-preset-gallery-min-width: var(--qk-control-touch-target); }
  .qk-table-size-picker:not([hidden]) { --qk-table-grid-cell: var(--qk-control-regular); }
  /* Toolbar units and embedded actions have their own measured layout. */
  :is(.qk-input__field,.qk-combobox__input,.qk-input-number__input,.qk-tags-input__input,.qk-tags-input__item-input,.qk-textarea__field):not(.qk-toolbar *) {
    font-size: max(1rem,var(--qk-type-body-font-size));
    line-height: var(--qk-type-heading-line-height);
  }
  :is(.qk-checkbox,.qk-radio-group__item,.qk-switch,.qk-tabs__trigger):not(.qk-toolbar *),
  :is(.qk-menu__item,.qk-command-palette__item,.qk-command-list__item,.qk-navigation-menu__trigger):not([hidden]) {
    --qk-control-size-height: var(--qk-control-touch-target);
    min-height: var(--qk-control-touch-target);
  }
  ${touchSizeCss}
  ${touchFieldCss}
  :is(.qk-input,.qk-combobox__control,.qk-select__trigger,.qk-textarea):not(.qk-toolbar *) {
    --qk-field-inset: var(--qk-space-surface-compact);
    border-radius: var(--qk-radius-group);
  }
  :is(.qk-input,.qk-combobox__control):not(.qk-toolbar *)
      :is(.qk-button,.qk-combobox__trigger),
  :is(.qk-field-action,.qk-field-action__slot):not(.qk-toolbar *,.qk-tags-input *) {
    width: var(--qk-control-touch-target);
    height: var(--qk-control-touch-target);
    max-height: none;
    padding: 0;
  }
  /* A transparent icon button must own the corners of its full touch slot. */
  .qk-field-action:not(.qk-toolbar *,.qk-tags-input *) { border-radius: 0; }
  :is(.qk-select__content,.qk-combobox__content,.qk-listbox__content--list):not([hidden]) {
    --qk-control-size-height: var(--qk-control-touch-target);
  }
  .qk-drawer__footer--bottom .qk-button,
  :is(.qk-dialog__footer,.qk-drawer__footer,.qk-choice-picker__actions,.qk-preset-picker__actions,.qk-time-picker__footer) > .qk-button:not(.qk-icon-button),
  :is(.qk-chat-composer__bar,.qk-picker__anchor,.qk-date-input__actions,.qk-time-input__actions) .qk-button {
    min-width: var(--qk-control-touch-target);
    min-height: var(--qk-control-touch-target);
  }
  ${touchButtonCss}
  ${touchTriggerCss}
  .qk-input-number:not(.qk-toolbar *) { container: qk-number / inline-size; }
  /* The native input also needs its full touch area in narrow fields without a wide stepper. */
  .qk-input-number:not(.qk-toolbar *) .qk-input-number__control { overflow: visible; }
  /* Keep at least 3.5rem for editing. Narrow embedded number fields retain their compact controls. */
  @container qk-number (min-width: 7rem) {
    .qk-input-number__control .qk-input-number__stepper {
      position: static;
      display: flex;
      flex-direction: row-reverse;
      flex-shrink: 0;
      width: auto;
      border: 0;
      background: transparent;
      pointer-events: auto;
      opacity: 1;
    }
    .qk-input-number__stepper .qk-input-number__stepper-button {
      width: min(var(--qk-control-touch-target),calc((100cqi - 3.5rem) / 2));
      height: var(--qk-control-touch-target);
      border: 0;
      border-radius: var(--qk-radius-control);
      touch-action: manipulation;
    }
    .qk-input-number__stepper-button::after {
      content: "";
      position: absolute;
      inset: 0;
    }
    .qk-input-number__stepper-button > :is([data-icon-name=triangleUp],[data-icon-name=triangleDown]) { display: none; }
    .qk-input-number__stepper-button > :is([data-icon-name=plus],[data-icon-name=minus]) { display: inline-flex; }
  }
}
`;
