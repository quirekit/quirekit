# @quirekit/chart-echarts

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

### Patch Changes

- Show stock prices and sparse surface grids in presentations and imported workbooks using the same price ordering and color scale as Word previews. Preserve gaps and draw positive and negative percentage stacks on their own sides of zero.

  幻灯片和导入的工作簿现可按 Word 预览的价格顺序和色阶显示股价图与曲面图。缺失数据保留原位，百分比堆叠图的正负数分别在零轴两侧计算。

## 0.5.0

### Patch Changes

- Box plots show the median line, and mean and outlier marks sit on the box of their own series.

  箱形图能看到中位线；有多个系列时，平均值和离群点画在自己的箱体上。

## 0.4.0

### Patch Changes

- Edit unrelated sheets in local XLSX templates that have a single fixed-size column, line or pie chart on a separate sheet. The chart sheet and its references stay read-only, with an original download and native parts preserved on save. Hosts can preload chart code for offline use.

  本地 XLSX 模板在独立工作表上包含一张符合条件的单格锚定柱形图、折线图或饼图时，可编辑其他工作表。图表及其源数据保持只读，支持下载原件，保存时原样保留相关部件。宿主可以提前加载图表代码以便离线查看。

## 0.3.3

### Patch Changes

- A chart with a single pie series now centers the pie in a plot wider than it is tall instead of squeezing it into the left half, so its slice labels no longer overlap.

  只有一个系列的饼图在宽大于高的绘图区里居中显示，不再被挤到左半边，扇区标签不再重叠。

## 0.3.2

### Patch Changes

- Word charts in Classic now keep the look stored in the document: line colors, dashes and marker shapes, number formats such as percentages and titles on axes, slice colors with "category: percentage" labels on pies and doughnuts, scatter points without connecting lines, the chart border, and the same automatic axis ticks as Word. Editing the data of such a chart keeps that look.

  Classic 中的 Word 图表按文档里保存的外观显示：折线颜色、虚线与数据标记形状，坐标轴的百分比等数字格式与标题，饼图和圆环图的扇区颜色与“类别：百分比”标签，散点图不连线，图表外框，以及与 Word 相同的自动刻度。编辑这类图表的数据后外观保持不变。

## 0.3.1

### Patch Changes

- Create editable XY scatter charts with independent series ranges, numeric axes, and five line and marker styles. Charts update with source data and support undo, AI review, room synchronization, and native XLSX round trips.

  创建可编辑的 XY 散点图，每个系列可指定独立范围，两个数值轴可设置上下界，支持五种连线和标记样式。图表随源数据更新，并支持撤销、AI 审阅、房间同步及原生 XLSX 保存重开。

## 0.3.0

### Patch Changes

- Preserve authored chart backgrounds and outlines in XLSX previews and exports. Render manual pie and doughnut placement, rotation, and slice paint so worksheet cells can show through transparent charts.

  XLSX 预览和导出保留原生图表填充与边线。饼图和环形图按手工绘图区、起始角和扇区样式绘制，透明区域可显示下方单元格。

- Preview native XLSX combination charts on their authored axes and retain each series’ source range. Respect fixed chart anchors, percentage ticks, and partial chart coverage in worksheet image and PDF exports.

  XLSX 组合图预览沿用原生坐标轴及各系列的数据范围。网格、图片和 PDF 支持固定位置的图框、百分比刻度与选区内的图表裁剪。

- Display imported workbook layouts, cell formats, merged ranges, and anchored chart previews from the original XLSX package.

  呈现 XLSX 原文件的行列布局、单元格格式、合并区域和锚定图表预览。

## 0.2.1

## 0.2.0

## 0.1.0

### Patch Changes

- Render more native Word charts from their saved data, including combination, scatter, bubble, and ChartEx plots. Paint embedded drawings inside text boxes and page notes, preserving the original DOCX chart data.

  从保存的数据渲染更多 Word 原生图表，包括组合图、散点图、气泡图和 ChartEx 图表。绘制文本框与页注中的嵌入对象，并保留原始 DOCX 图表数据。

## 0.0.3

## 0.0.2
