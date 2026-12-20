// Local terminology links are deliberately narrow. A weak match must never displace a literal hit.
const concepts = [
  ["收入", "销售额", "营业额", "营收", "revenue", "sales"],
  ["成本", "支出", "花费", "开销", "expenses", "costs", "expenditure"],
  ["利润", "盈利", "profit", "earnings"], ["预算", "经费", "budget", "funding"],
  ["风险", "隐患", "风险点", "risk", "hazard"], ["截止日期", "截止时间", "期限", "到期", "deadline", "due date"],
  ["合同", "协议", "合约", "contract", "agreement"], ["客户", "顾客", "客户群", "customer", "client"],
  ["人员", "员工", "雇员", "人力资源", "employees", "staff", "workforce"],
  ["进度", "进展", "里程碑", "progress", "milestone"], ["目标", "目的", "objective", "goal"],
  ["退款", "退费", "refund"], ["赔偿", "赔付", "compensation"], ["违约", "毁约", "breach"],
  ["增长率", "增幅", "growth rate"], ["负责人", "责任人", "牵头人", "负责人姓名", "owner"],
  ["签署", "签约", "签字", "签名", "signature", "signing"], ["差旅", "出差", "business travel"]
];

/** @param phrase - Normalized search query. @returns Bilingual alternatives for the concepts present in the question. */
export function relatedTerms(phrase: string): string[] {
  const words = new Set(phrase.split(/[^a-z]+/u));
  return concepts.flatMap(group => group.some(term => /^[a-z]+$/u.test(term) ? words.has(term) : phrase.includes(term))
    ? group.filter(term => term !== phrase) : []).slice(0, 24);
}
