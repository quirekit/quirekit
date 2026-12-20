import type { QuireKitLicenseCheck, QuireKitProduct } from "../types";

const reported = new Set<string>();

const reasons: Readonly<Record<string, string>> = {
  missing: "未设置授权码",
  malformed: "授权码格式无效",
  signature: "授权码签名无效",
  revoked: "授权码已被吊销",
  product: "授权码不包含该产品",
  domain: "授权码不包含当前域名",
  "updates-expired": "当前版本晚于授权码的可升级截止日期",
  expired: "授权码已到期",
  certificate: "OEM 子码缺少有效的厂商证书",
  application: "宿主声明的产品名称与 OEM 证书不符",
  vendor: "OEM 子码不是该证书的厂商签发的",
  "certificate-lapsed": "OEM 子码签发于厂商证书到期之后，需要厂商续费后的新证书",
  countersign: "OEM 子码缺少签发系统加签，或离线子码未按规则绑定地址",
  unsupported: "当前环境不支持授权码验签（需要 WebCrypto Ed25519）"
};

/**
 * Logs one console explanation per product and reason; never throws or blocks features.
 * @param product - Product line running without a valid license.
 * @param check - Failed check.
 */
export function reportEvaluation(product: QuireKitProduct, check: QuireKitLicenseCheck): void {
  const token = `${product}:${check.reason ?? check.status}`;
  if (reported.has(token)) return;
  reported.add(token);
  console.info(`[QuireKit] ${product}：${reasons[check.reason ?? ""] ?? "未授权"}，以 QuireKit 开发版运行，功能不受限制，界面与导出的 DOCX、PDF、OFD 带“QuireKit 开发版”标识。`
    + "免费开发，上线授权：上线前调用 setQuireKitLicense(key) 设置有效授权码，即可去除界面与导出文件中的标识。"
    + "教育、公益与非商业开源项目可申请免费授权码。");
}
