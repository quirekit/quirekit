# @quirekit/whiteboard-excalidraw

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Organize whiteboards into searchable pages in Vue and React, reuse editable layouts and stickers, point with a fading laser and preview erasures. Opt into AI suggestions for the current page. Save the whole board as .qboard or export a single .excalidraw scene or PNG. Existing single-page scenes keep their format. The legacy adapter refuses page collections to prevent losing other pages.

  Vue 和 React 灵感白板支持多页、搜索、可编辑模板和贴纸，新增渐隐激光笔、橡皮擦除预览和可选的当前页 AI 助手。可用 .qboard 保存整本，或单独导出一页 .excalidraw 和 PNG。原单页场景继续沿用原格式，旧版适配器拒绝打开页集以免丢失其他页。

- Whiteboards now include local help, a searchable library with reusable shapes and personal collections, and website cards. Save and restore cards without opening the site. Interactive previews require a user action and respect the host’s allowed origins. Older readers need an update to open editable boards containing web cards.

  白板新增本地帮助、可搜索的内置与个人素材库，以及能保存和恢复的网页卡片。网页预览需主动加载，并遵循宿主允许的来源。旧版读取器需升级后才能打开含网页卡片的可编辑白板。

## 0.4.0

## 0.3.3

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

## 0.1.0

## 0.0.3

### Patch Changes

- The whiteboard editor now opens when the app is bundled with code splitting that exposes CommonJS packages only as a default export, as esbuild does for dynamically imported React.

  用会把 CommonJS 包只作为默认导出提供的方式拆包时（例如 esbuild 拆包后动态导入 React），白板编辑器现在也能正常打开。

## 0.0.2
