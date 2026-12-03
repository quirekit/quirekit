/** User-editable starter prompts for scoped workbook workflows. */
export const workbookTaskPrompts = {
  fill: [
    { title: "根据参考数据填充", prompt: "请参考已选区域的样例和对应行的数据，补齐目标区域的空格，并提交审阅。" }
  ],
  split: [
    { title: "识别分列规则", prompt: "请根据源文本拆出一致的字段，检查分列预览，并提交写入方案供我审阅。" },
    { title: "从自由文本提取", prompt: "请逐行从原文提取订单号、金额和日期，缺失的字段留空。请预览实际结果后提交审阅。" }
  ],
  formula: [
    { title: "按行计算差额", prompt: "请为目标范围逐行生成差额公式，并说明引用了哪两列。" },
    { title: "按条件求和", prompt: "请生成一个按条件求和的公式，在审阅中显示实际计算结果。" }
  ],
  analysis: [
    { title: "解读所选数据", prompt: "请概括所选数据的内容，指出值得核对的数值，并列出依据。" },
    { title: "汇总数值列", prompt: "请汇总选区中的数值列，说明统计的范围、计算口径及样本数。" },
    { title: "定位缺项和异常", prompt: "请检查所选数据中的空白、类型不一致或明显异常，并给出所在的单元格。" }
  ],
  chart: { title: "生成可编辑图表", prompt: "请用选区的实际数据生成一张合适的可编辑图表，说明引用的范围，并提交审阅。" },
  report: { title: "生成汇总表", prompt: "请把选区生成一张可编辑的汇总工作表，保留每行数据的来源，为数值列计算合计和平均值，并提交审阅。" },
  forecast: { title: "生成线性预测", prompt: "请用选区内的期次和值建立线性预测，生成后续两期的可编辑公式和趋势图，标明来源并提交审阅。" }
} as const;
