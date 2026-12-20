# @quirekit/ui-react

Native QuireKit controls for React 18 and 19. Both adapters use the same theme, artwork, localized messages, keyboard rules and generated CSS. The React package uses Ark UI React and runs without Vue.

Use matching versions of `react` and `react-dom` in the range `^18.0.0 || ^19.0.0`. For TypeScript, use the latest `@types/react` and `@types/react-dom` releases for your React major version.

Install the package in an existing React application. See the [interactive examples and API](https://design.quirekit.com/react/components/) for usage.

```sh
pnpm add @quirekit/ui-react
```

```tsx
import { QuireButton, QuireSelect, QuireThemeProvider, createTheme } from "@quirekit/ui-react";
import "@quirekit/ui-react/styles.css";

const theme = createTheme({ scheme: "light" });
const access = [{ value: "team", label: "Team" }, { value: "private", label: "Private" }];

export function Share() {
  return <QuireThemeProvider theme={theme}>
    <QuireSelect label="Access" items={access} defaultValue="team" name="access" />
    <QuireButton color="primary" variant="solid" type="submit">Share</QuireButton>
  </QuireThemeProvider>;
}
```

Import the stylesheet once per application. It includes the shared preset's complete CSS. Use `QuireLocaleProvider locale="en"` for English component text. For a controlled selection, pass `value` and `onValueChange`. Use `null` to clear the selection. Dialog and tooltip roots accept `open` and `onOpenChange`. Their triggers accept a single ref-capable element with `asChild`.

The [paired inventory](tests/components.json) covers 238 public exports, including compound parts and providers. It includes configured toolbars, EditBar, forms, menus, image previews and chat controls. The host owns editor instances and product commands.

From the repository root, build the dependencies and start either the [React site](../../apps/design-react) or the [interactive document example](examples/main.tsx). The site serves runnable TSX, props and Markdown on port 3216. The example demonstrates keyboard and focus behavior on port 5216.

```sh
pnpm --filter '@quirekit/ui-react...' build
pnpm design:react:dev
pnpm --filter @quirekit/ui-react dev
```

[中文](README.zh-CN.md)
