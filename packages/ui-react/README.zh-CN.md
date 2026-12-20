# @quirekit/ui-react

QuireKit 的原生 React 控件支持 React 18 和 19，使用 Ark UI React。主题、图标、语言包、键盘规则和生成样式与 Vue 共用，运行时无需安装 Vue。

应用应安装相同版本的 `react` 和 `react-dom`，支持范围为 `^18.0.0 || ^19.0.0`。TypeScript 项目请使用对应主版本的最新 `@types/react` 和 `@types/react-dom`。

已有 React 项目可以直接安装组件包。打开[组件目录](https://design.quirekit.com/react/components/)试用示例并查看 API。

```sh
pnpm add @quirekit/ui-react
```

```tsx
import { QuireButton, QuireSelect, QuireThemeProvider, createTheme } from "@quirekit/ui-react";
import "@quirekit/ui-react/styles.css";

const theme = createTheme({ scheme: "light" });
const access = [{ value: "team", label: "团队可见" }, { value: "private", label: "仅自己" }];

export function Share() {
  return <QuireThemeProvider theme={theme}>
    <QuireSelect label="可见范围" items={access} defaultValue="team" name="access" />
    <QuireButton color="primary" variant="solid" type="submit">分享</QuireButton>
  </QuireThemeProvider>;
}
```

应用只需引入一次完整的预设样式。英文界面用 `QuireLocaleProvider locale="en"`。受控单选使用 `value` 与 `onValueChange`，传入 `null` 清空选项。对话框和提示的根组件用 `open` 和 `onOpenChange` 管理显隐，触发器使用 `asChild` 时放入一个能接收 ref 的元素。

[两端清单](tests/components.json)涵盖 238 个公开导出，包括组件、组合子件和 Provider。现已提供配置式工具栏、EditBar、表单、菜单、图片预览和 Chat 等组件。编辑器实例和产品命令由宿主负责。

在仓库根目录构建依赖，再分别启动[React 文档](../../apps/design-react)或[文稿交互示例](examples/main.tsx)。文档在 3216 端口提供可运行的 TSX、属性表和 Markdown，示例在 5216 端口展示键盘与焦点交互。

```sh
pnpm --filter '@quirekit/ui-react...' build
pnpm design:react:dev
pnpm --filter @quirekit/ui-react dev
```

[English](README.md)
