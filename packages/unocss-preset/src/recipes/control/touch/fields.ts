/** Paint joined controls on the same five steps, independently of the minimum tapping distance. */
const faces = { xs: "dense", sm: "regular", md: "comfortable", lg: "large", xl: "touch-target" };
const rangeFields = [".qk-date-range-picker__control", ".qk-time-range-picker__control", ".qk-date-time-range-picker__control"];
const fields = [
  ".qk-input", ".qk-input-number", ".qk-select__trigger", ".qk-combobox__control",
  ".qk-date-input__control", ".qk-time-input__control", ...rangeFields,
  ".qk-tags-input__control", ".qk-segmented"
];

/** Keep the badge pinned to the visible corner even when the button reserves space for taps. */
export const touchSizeCss = Object.entries(faces).map(([size, role]) => `
  .qk-badge:has(> :is(.qk-icon-button--${size},.qk-button--${size})),
  .qk-icon-button--${size}, .qk-button--${size} { --qk-button-face: var(--qk-control-${role}); }
  :is(${fields.map(field => field + "--" + size).join(",")}) { --qk-field-face: var(--qk-control-${role}); }
`).join("");

/** Keep a continuous seam in a vertical stack. Side-by-side controls have free space above and below. */
export const touchFieldCss = `
  /* Keep a tap at the top of the editor from being redirected to the nearby header action. */
  .qk-field__header:has(.qk-field__meta .qk-icon-button--inline) {
    margin-block-end: var(--qk-space-inline-tight);
  }
  :is(${fields.join(",")}):not(.qk-toolbar *,.qk-segmented--vertical) {
    --qk-control-size-height: var(--qk-field-face, var(--qk-control-comfortable));
    min-height: var(--qk-control-size-height);
    margin-block: max(0px,calc((var(--qk-control-touch-target) - var(--qk-control-size-height)) / 2));
  }
  /* Range fields wrap endpoints and actions onto separate rows. Only single-line fields have a fixed height. */
  :is(.qk-input,.qk-input-number,.qk-combobox__control,.qk-select__trigger,
      .qk-date-input__control,.qk-time-input__control,.qk-segmented--horizontal):not(.qk-toolbar *,${rangeFields.join(",")}) {
    height: var(--qk-control-size-height);
  }
  /* Fit the timestamp next to the action group while preserving the gap between its buttons. */
  .qk-date-input__control:has(> .qk-date-input__segments .qk-date-time-picker__year) {
    column-gap: 0;
  }
  .qk-date-time-range-picker__control { row-gap: 0; }
  .qk-control-group--vertical :is(.qk-input,.qk-select__trigger):not(.qk-toolbar *) {
    --qk-control-size-height: var(--qk-control-touch-target);
    margin-block: 0;
  }
  /* The actual editable element covers the reserved row, including its transparent edges. */
  :is(.qk-input__field,.qk-input-number__input,.qk-combobox__input):not(.qk-toolbar *) {
    height: var(--qk-control-touch-target);
  }
  /* Rounded corners must not leave gaps in the rectangular target around an arrow. */
  :is(.qk-combobox__trigger,.qk-select__trigger,.qk-input-number__stepper-button):not(.qk-toolbar *) { position: relative; }
  /* WebKit can apply the pseudo-element inside a toolbar even when the trigger is excluded.
     Let the trigger itself opt in so an unpositioned arrow never covers adjacent actions. */
  :is(.qk-select__trigger,.qk-segmented--horizontal > .qk-segmented__item,
      .qk-combobox__trigger):not(.qk-toolbar *) {
    --qk-field-touch-content: "";
  }
  :is(.qk-select__trigger,.qk-segmented--horizontal > .qk-segmented__item,
      .qk-combobox__trigger):not(.qk-toolbar *)::after {
    content: var(--qk-field-touch-content, none);
    position: absolute;
    inset-inline: calc(-1 * var(--qk-border-width-default));
    top: 50%;
    transform: translateY(-50%);
    height: var(--qk-control-touch-target);
  }
  /* A value that opens a picker keeps the whole tap row, also when a range wraps its endpoints. */
  .qk-picker__value:not(.qk-toolbar *) { position: relative; }
  .qk-picker__value:not(.qk-toolbar *)::after {
    content: "";
    position: absolute;
    inset-inline: 0;
    top: 50%;
    transform: translateY(-50%);
    height: var(--qk-control-touch-target);
  }
  .qk-combobox__trigger:not(.qk-toolbar *)::after {
    inset-inline: 0;
  }
  .qk-segmented--vertical > .qk-segmented__item:not(.qk-toolbar *) {
    min-height: var(--qk-control-touch-target);
  }
`;
