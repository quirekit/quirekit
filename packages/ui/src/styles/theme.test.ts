// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, defineComponent, h, nextTick, shallowRef } from "vue";
import { createTheme, defaultTheme, resolveThemeOverrides, type QuireKitThemeOverrides } from "../theme";
import { resolveThemeScope, resolveThemeSurfaceStyle } from "./surface";
import { createUiThemeCssVariables, createUiThemeOverrideStyle } from "./theme";

afterEach(() => vi.restoreAllMocks());

describe("shared UI theme CSS projection", () => {
  it("retains one immutable projection for repeated reads of the same theme", () => {
    const theme = createTheme();
    const variables = createUiThemeCssVariables(theme);

    expect(createUiThemeCssVariables(theme)).toBe(variables);
    expect(Object.isFrozen(variables)).toBe(true);
    expect(variables["--qk-color-selection-document"]).toBe(theme.color.selection.document);
  });

  it("isolates replacement themes and reuses a previously selected theme", () => {
    const custom = createTheme({ scheme: "dark", sources: { primary: "#7257d5" } });
    const initial = createUiThemeCssVariables(defaultTheme);
    const replacement = createUiThemeCssVariables(custom);

    expect(replacement).not.toBe(initial);
    expect(replacement["--qk-color-selection-document"]).toBe(custom.color.selection.document);
    expect(initial["--qk-color-selection-document"]).toBe(defaultTheme.color.selection.document);
    expect(createUiThemeCssVariables(defaultTheme)).toBe(initial);
  });

  it("avoids CSS rewrites on unrelated Vue updates while retaining theme changes", async () => {
    const theme = shallowRef(defaultTheme);
    const selection = shallowRef(0);
    const host = document.createElement("div");
    const app = createApp(defineComponent({
      setup: () => () => h("div", {
        style: createUiThemeCssVariables(theme.value)
      }, String(selection.value))
    }));
    app.mount(host);
    const surface = host.firstElementChild as HTMLElement;
    const setProperty = vi.spyOn(surface.style, "setProperty");

    try {
      selection.value += 1;
      await nextTick();
      expect(surface.textContent).toBe("1");
      expect(setProperty).not.toHaveBeenCalled();

      theme.value = createTheme({ scheme: "dark", sources: { primary: "#246b55" } });
      await nextTick();
      expect(setProperty).toHaveBeenCalled();
      expect(surface.style.getPropertyValue("--qk-color-selection-document"))
        .toBe(theme.value.color.selection.document);
    } finally {
      app.unmount();
    }
  });
});

it("copies only permitted paths and projects their derived tokens onto native roots", () => {
  const base = createTheme({ scheme: "dark" });
  expect(resolveThemeOverrides(base, {})).toBe(base);
  expect(resolveThemeOverrides(base, { scheme: "light", components: { Menu: { other: "ignored" } } } as unknown as QuireKitThemeOverrides)).toBe(base);
  const local = resolveThemeOverrides(base, { control: { regular: "40px" } });
  expect(Object.isFrozen(local.control)).toBe(true);
  expect(local.color).toBe(base.color);
  expect(createUiThemeCssVariables(local)["--qk-menu-item-height"]).toBe("40px");
  const style = createUiThemeOverrideStyle({ components: { Menu: { itemHeight: "44px" } } }, local);
  expect(style).toEqual({ "--qk-menu-item-height": "44px" });
});

it("restores an explicit replacement inside a scoped host and resets inherited prose spacing", () => {
  const outer = resolveThemeScope(undefined, defaultTheme);
  const article = resolveThemeScope(outer, undefined, { components: { Prose: { blockSpace: "2em" } } });
  const replacement = resolveThemeScope(article, createTheme({ scheme: "dark" }));
  expect(replacement.host).toBe(defaultTheme);
  const style = resolveThemeSurfaceStyle(replacement.theme);
  expect(style["--qk-prose-default-block-space"]).toBe("initial");
  const inner = resolveThemeSurfaceStyle(article.theme, "contents", outer.theme);
  expect(inner["--qk-prose-default-block-space"]).toBe("2em");
  expect(inner["--qk-color-action-primary"]).toBeUndefined();
  expect(resolveThemeSurfaceStyle(article.theme, "contents", outer.theme)).toBe(inner);
});
