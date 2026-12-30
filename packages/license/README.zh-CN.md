# @quirekit/license

[English](./README.md) | 简体中文

管理 QuireKit 商业功能在应用中的许可证设置和检查。

## 安装

```bash
pnpm add @quirekit/license
```

## 使用方式

应用启动时通过 `setQuireKitLicense()` 设置已获得的许可证；使用 `checkQuireKitLicense()` 查看当前检查结果。许可证内容由授权方提供，本包不会替你生成授权。

### 标准授权期限

| 方式 | 生效规则 |
| --- | --- |
| 版本截止 | 截止日期当日及之前发布的版本可一直使用，历史授权码沿用此规则。 |
| 限时使用 | `expiresAt` 是 Unix 毫秒时间戳。到期时检查返回 `invalid`，原因为 `expired`，产品重新显示「QuireKit 开发版」标识。 |
| 永久授权 | 覆盖约定产品和地址范围内的所有版本。 |

使用支持新期限的商业组件版本接入限时或永久授权。续期后调用 `setQuireKitLicense(newKey)`，已挂载的组件会重新检查。
授权方签发不绑定地址的授权码后，可在没有网页地址的桌面应用和 Node 程序里使用。限时授权离线读取本机时钟。

AI 手稿整理使用 `whiteboard` 产品授权。14 种笔刷、工作坊、协作客户端和文件转换均按 MIT 提供，无需授权码。

### OEM 厂商

只有允许离线签发的可信厂商可选择永久证书。离线子码仍要绑定 1 到 5 个地址。

把 QuireKit 集成进自己的产品、交付给多家客户部署的厂商，持有 OEM 证书，并给每家客户签一个子码：

1. 在 QuireKit 签发系统的厂商账号中生成签发密钥，QuireKit 据此签发写明贵方产品的证书（`qkc1_…`）。
2. 在产品代码中调用 `setQuireKitOemCertificate(certificate, { application: "<证书上的产品名称>" })`。
3. 每家客户在签发系统中签一个子码（`qks1_…`），签发系统核对证书并加签后，在该客户的部署中用 `setQuireKitLicense()` 设置。
   加签的子码可以不绑定地址，供桌面端与服务端使用；内网部署按客户实际访问地址绑定。

续费只更换下一个产品版本里随附的证书，客户手里的子码不用换；证书到期后不能再签新子码。

持有允许离线签发证书的厂商，也可以运行 `npx quirekit-oem keygen` 与
`npx quirekit-oem issue --certificate cert.txt --licensee "<客户名称>" --domains <地址>` 离线签发，或调用
`@quirekit/license/issue` 的 `signQuireKitSubLicense(vendorPrivateKey, certificate, { licensee, domains, offline: true })`。
离线子码必须绑定 1 到 5 个地址：域名、`*.example.com`、IPv4 地址或最宽一个 C 段（如 `192.168.10.*`）。

## 相关说明

- [相关包](../classic-pro/README.zh-CN.md)

## 许可

[MIT](./LICENSE.md)；第三方声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。
