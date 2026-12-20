import type { StorageField } from "@quirekit/storage";

/** Settings of an S3-compatible connection. */
export const s3Fields: readonly StorageField[] = [
  {
    name: "endpoint", type: "url", required: true, placeholder: "https://s3.us-east-1.amazonaws.com",
    label: { en: "Service address", "zh-CN": "服务地址" },
    help: {
      en: "Without the bucket name. The bucket must allow requests from this web page and expose the ETag header.",
      "zh-CN": "不含存储桶名。存储桶的跨域规则需要允许当前网页，并公开 ETag 响应头。"
    }
  },
  { name: "bucket", type: "text", required: true, label: { en: "Bucket", "zh-CN": "存储桶" } },
  {
    name: "region", type: "text", placeholder: "us-east-1", label: { en: "Region", "zh-CN": "区域" },
    help: { en: "Use auto for Cloudflare R2.", "zh-CN": "Cloudflare R2 填 auto。" }
  },
  { name: "prefix", type: "text", placeholder: "documents", label: { en: "Folder in the bucket", "zh-CN": "桶内目录" } },
  {
    name: "addressing", type: "select", defaultValue: "path", label: { en: "Bucket address style", "zh-CN": "存储桶地址形式" },
    options: [
      { value: "path", label: { en: "After the address (host/bucket)", "zh-CN": "写在路径中（域名/桶名）" } },
      { value: "host", label: { en: "Before the address (bucket.host)", "zh-CN": "写在域名前（桶名.域名）" } }
    ],
    help: { en: "Alibaba Cloud OSS and Tencent COS need the second style.", "zh-CN": "阿里云 OSS 和腾讯云 COS 需选第二种。" }
  },
  { name: "accessKeyId", type: "text", label: { en: "Access key ID", "zh-CN": "访问密钥 ID" } },
  {
    name: "secretAccessKey", type: "secret", label: { en: "Secret access key", "zh-CN": "访问密钥" },
    help: { en: "Use a key that can only reach this bucket.", "zh-CN": "请使用只能访问这个存储桶的密钥。" }
  },
  { name: "sessionToken", type: "secret", label: { en: "Session token (temporary keys only)", "zh-CN": "会话令牌（仅临时密钥需要）" } }
];
