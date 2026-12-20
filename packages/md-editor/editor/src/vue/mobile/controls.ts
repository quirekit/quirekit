import type { QuireKitThemeOverrides } from "@quirekit/ui";

/** The elevated mobile toolbar supplies its own surface. The popover only positions it. */
export const mobileFloatingTheme = {
  components: { Popover: { background: "transparent", shadow: "none" } },
} satisfies QuireKitThemeOverrides;
