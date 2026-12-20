import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import {
  QuireListbox, QuirePresetGallery, QuireTreeView, QuireProgress, QuireChatComposer,
  QuireButton, QuireDialogRoot, QuireDialogContent, QuireIcon, QuireIconButton, QuireKbd, QuireLocaleProvider,
  QuireSelect, QuireThemeProvider, QuireToolbar, QuireToolbarToggle, createTheme, quireKitEn, quireKitZhCN
} from "../src";

test("server rendering preserves button defaults, slot order and busy semantics", () => {
  const normal = renderToString(<QuireButton leading="Before" trailing="After">Save</QuireButton>);
  expect(normal).toContain('type="button"');
  expect(normal).toContain("qk-button--neutral-ghost qk-button--md");
  expect(normal).toMatch(/Before.*Save.*After/);
  expect(normal).not.toMatch(/disabled|aria-busy/);
  const busy = renderToString(<QuireButton busy block variant="link" leading="Before">Save</QuireButton>);
  expect(busy).toContain('aria-busy="true"');
  expect(busy).toContain('data-state="busy"');
  expect(busy).toContain("disabled");
  expect(busy).toContain("qk-button--link qk-button--block");
  expect(busy).toMatch(/qk-button__spinner.*Save/);
  expect(busy).not.toContain("Before");
});

test("content buttons preserve the native action and custom layout", () => {
  const content = renderToString(<QuireButton layout="content" disabled><span>Slide</span></QuireButton>);
  expect(content).toContain('type="button"');
  expect(content).toContain("disabled");
  expect(content).toContain("qk-button-content");
  expect(content).not.toContain("qk-button__label");
  expect(content).toContain("><span>Slide</span></button>");
});

test("icon-only actions have an accessible name and use normalized artwork", () => {
  const markup = renderToString(<QuireIconButton shape="circle" label="Go"><QuireIcon name="check" /></QuireIconButton>);
  expect(markup).toContain("qk-icon-button--circle");
  expect(markup).toContain('aria-label="Go"');
  expect(markup).toContain('aria-hidden="true"');
  expect(markup).toContain("<svg");
  expect(renderToString(<QuireKbd keys={["⌘", "↵"]} />)).toContain("Command + Enter");
});

test("locale providers are scoped and closed portals render no browser-only surfaces", () => {
  const select = <QuireSelect label="Language" items={[]} />;
  const markup = renderToString(<QuireThemeProvider theme={createTheme({ scheme: "dark" })}>
    <QuireLocaleProvider locale="en-US">{select}</QuireLocaleProvider>
    {select}
    <QuireDialogRoot><QuireDialogContent title="Closed layer" /></QuireDialogRoot>
  </QuireThemeProvider>);
  expect(markup).toContain(quireKitEn.messages.select.placeholder);
  expect(markup).toContain(quireKitZhCN.messages.select.placeholder);
  expect(markup.match(/data-qk-scheme="dark"/g)).toHaveLength(1);
  expect(markup).not.toMatch(/Closed layer|qk-select__content/);
});

test("mixed selection retains its accessible state and active styling", () => {
  const markup = renderToString(<QuireToolbar label="Format" orientation="vertical">
    <QuireToolbarToggle label="Bold" pressed="mixed" />
  </QuireToolbar>);
  expect(markup).toContain('aria-orientation="vertical"');
  expect(markup).toContain('aria-pressed="mixed"');
  expect(markup).toContain('data-state="on"');
  expect(markup).toContain('data-mixed=""');
});

test("nested theme overrides retain the outer scheme and untouched component fields during SSR", () => {
  const dark = createTheme({ scheme: "dark" });
  const markup = renderToString(<QuireThemeProvider theme={dark} overrides={{ components: { Popover: { shadow: "none" } } }}>
    <QuireThemeProvider overrides={{ typography: { body: { fontSize: "15px" } }, components: {
      Menu: { itemHeight: "44px" }, Popover: { background: "transparent" }
    } }}><QuireButton>Scoped</QuireButton></QuireThemeProvider>
  </QuireThemeProvider>);
  expect(markup.match(/data-qk-scheme="dark"/g)).toHaveLength(2);
  expect(markup).toContain("--qk-type-body-font-size:15px");
  expect(markup).toContain("--qk-popover-shadow:none");
  expect(markup).toContain("--qk-popover-background:transparent");
  expect(markup).toContain("--qk-menu-item-height:44px");
  expect(dark.color.surface.overlay).not.toBe("transparent");
});

test("layout options reach the owning content without changing sibling defaults", () => {
  const html = renderToString(<>
    <QuireTreeView nodes={[]} label="Files" indent={12} triggerGap={0} />
    <QuireTreeView nodes={[]} label="Defaults" />
    <QuireListbox label="Choices" items={[]} maxHeight="14rem" />
    <QuirePresetGallery label="Styles" items={[]} maxHeight="36dvh" />
    <QuireProgress label="Budget" shape="circle" circleSize={12} circleThickness={2} showValue={false} />
    <QuireChatComposer label="Message" inlineActionsOnNarrow />
  </>);
  expect(html.match(/--qk-tree-view-indent:12px/g)).toHaveLength(1);
  expect(html).toContain("--qk-tree-view-trigger-gap:0px");
  expect(html).toContain("max-height:14rem");
  expect(html).toContain("max-height:36dvh");
  expect(html).toContain("--size:12px");
  expect(html).toContain("--thickness:2px");
  expect(html).toContain('data-inline-actions-on-narrow="true"');
});
