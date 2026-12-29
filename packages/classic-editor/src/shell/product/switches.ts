import { createTheme, type QuireKitTheme, type QuireKitMenuEntry } from "@quirekit/ui/shared";
import { resolveBuiltinClassicEditorMessage as message } from "../../localization";

/**
 * @param id - Setting exposed in the product header.
 * @param current - Current choice from the live workspace.
 * @param locale - Interface language.
 * @param label - Optional host override for the group title.
 * @returns The trigger and its labelled, single-choice menu.
 */
export function classicSwitch(id: "theme" | "backend" | "locale", current: string, locale: "zh-CN" | "en", label?: string) {
  const en = locale === "en";
  const name = label ?? (id === "theme" ? (en ? "Appearance" : "外观")
    : message(locale, id === "backend" ? "renderingBackend" : "interfaceLanguage"));
  const choices = id === "theme" ? [
    { label: en ? "Light" : "浅色", value: "light" },
    { label: en ? "Dark" : "深色", value: "dark" },
    { label: en ? "System" : "跟随系统", value: "system" }
  ] : id === "backend" ? [{ label: "Canvas", value: "canvas" }, { label: "SVG", value: "svg" }]
    : [{ label: "中文", value: "zh-CN" }, { label: "English", value: "en" }];
  const active = choices.find(option => option.value === current)?.label;
  const icon = id === "backend" ? "appWindow" : id === "locale" ? "languages"
    : current === "light" ? "sun" : current === "dark" ? "moon" : "sunMoon";
  const items: QuireKitMenuEntry[] = [{value:id, kind:"radio-group", label:name, selectedValue:current, children:choices}];
  return { id, icon, current, locale, override:label, items, label:name, title:active ? name + (en ? ": " : "：") + active : name };
}

/**
 * @param theme - Host theme, including custom dimensions, type and motion.
 * @param preference - Saved user preference.
 * @param dark - Current system appearance.
 * @returns The same theme or a replacement of only its palette and shadows.
 */
export function classicAppearance(theme: QuireKitTheme, preference: string, dark: boolean) {
  const scheme = preference === "system" ? (dark ? "dark" : "light") : preference;
  if ((scheme !== "light" && scheme !== "dark") || scheme === theme.scheme) return theme;
  const { scales, alphaScales, color, elevation } = createTheme({profile:theme.profile, sources:theme.sources, scheme});
  return { ...theme, scheme, scales, alphaScales, color, elevation } satisfies QuireKitTheme;
}

/**
 * @param owner - The editor's window, including when mounted inside an iframe.
 * @param initial - Host fallback when there is no saved choice.
 * @param update - Apply a new user preference or a system appearance change.
 * @returns A private subscription with storage-safe selection and disposal.
 */
export function watchClassicAppearance(owner: Window, initial: string, update: (value: string, dark: boolean) => void) {
  const key = "quirekit.classic.theme-preference";
  const media = owner.matchMedia("(prefers-color-scheme: dark)");
  let value = initial;
  try {
    const saved = owner.localStorage.getItem(key);
    if (saved === "light" || saved === "dark" || saved === "system") value = saved;
  } catch { /* Private frames can still change the in-memory preference. */ }
  /** Keep explicit light and dark choices independent of the system. */
  function sync(): void { if (value === "system") update(value, media.matches); }
  media.addEventListener("change", sync);
  update(value, media.matches);
  return {
    /** @param choice - One of the supported menu values. */
    select(choice: string | undefined) {
      if (choice !== "light" && choice !== "dark" && choice !== "system") return;
      value = choice;
      try { owner.localStorage.setItem(key, value); } catch { /* Embedded storage may be disabled. */ }
      update(value, media.matches);
    },
    /** Stop observing when a document host is removed. */
    dispose() { media.removeEventListener("change", sync); }
  };
}
