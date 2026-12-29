# @quirekit/whiteboard-core

为 QuireKit 白板声明和安装扩展。扩展定义可复用，每个工作区独立持有选项、存储、命令表和生命周期。包的入口无需 DOM 即可加载。场景校验由 `@quirekit/whiteboard` 负责，浏览器绘制与交互由 `@quirekit/whiteboard-editor` 提供。

[插件目录](https://docs.quirekit.com/whiteboard/plugins) · [开发插件](https://docs.quirekit.com/whiteboard/extensions)

## 给选中对象增加「标红」

准备具有明确宽高的 `#board` 容器，然后安装以下扩展。画一笔，切到选择工具后右键点击笔迹即可标红。

```sh
pnpm add @quirekit/whiteboard @quirekit/whiteboard-core @quirekit/whiteboard-editor @quirekit/unocss-preset
```

```ts
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { Extension, type Intent, type State } from "@quirekit/whiteboard-core";
import { createWhiteboardWorkspace, StarterKit } from "@quirekit/whiteboard-editor";
import "@quirekit/unocss-preset/quirekit.css";
import "@quirekit/whiteboard-editor/styles.css";

const Emphasis = Extension.create({
  name: "emphasis",
  addOptions: () => ({ color: "#d4380d" }),
  addCommands() {
    return {
      emphasize: ({ selection }: State): Intent | false =>
        selection.length
          ? { upsert: selection.map(item => ({ ...item, strokeColor: this.options.color })) }
          : false
    };
  },
  addContextMenuItems: () => ({
    emphasis: { command: "emphasize", label: { zh: "标红", en: "Mark red" }, icon: "inkPen" }
  })
});

const editor = await createWhiteboardWorkspace({
  container: document.querySelector<HTMLElement>("#board")!,
  document: createWhiteboardDocument("example"),
  extensions: [StarterKit.configure({ laser: false }), Emphasis]
});

editor.commands.setBrush("pencil");
```

也可以在对象已选中时调用以下代码，复制后标红，两步只创建一条撤销记录。

```ts
if (editor.can().emphasize()) {
  editor.chain().duplicateSelection().emphasize().run();
}
```

- 工作区省略 `extensions` 时启用完整预设。显式传入数组时，只有列出的扩展参与安装。预设负责绘图工具和笔刷，选择、导航、历史和已有文件解码仍由工作区提供。
- 命令生成修改意图，预检也会调用它。保持命令纯净。异步工作放到 `addTasks`，调用时指定 `scope` 为 `page` 或 `selection`。空选区请求会失败。
- 笔刷输出局部坐标的闭合轮廓，工具输出原生对象。保存后无需插件即可查看这些内容。插件由可信应用代码提供，不能从白板文件加载脚本。
- 手动创建的工作区在离开页面时调用 `editor.destroy()`。Vue 与 React 的工作区组件自行负责卸载。
