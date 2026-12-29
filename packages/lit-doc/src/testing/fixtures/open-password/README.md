# Word 打开密码夹具

- `open-password.docx` 由 Microsoft Word for Mac 16.109.2 将原创正文“QuireKit 本地打开密码样本”设置打开密码后保存。密码为 `Quire-本地42`。msoffcrypto-tool 6.1.0 在本机验证密码和包的 HMAC，解密出的 ZIP 为 13567 字节，SHA-256 为 `dd6a2b89cf10c2e62264efbfa8a9bcf4d6dfecc247276a7134cf2a7d01e92891`。
- `readonly-open-password.docx` 由 msoffcrypto-tool 6.1.0 使用同一测试密码封装仓库已有的 [Word 只读夹具](../../../../../lit-docx/tests/fixtures/protection/word-16.109.2-protect-readonly-cjk.docx)。独立解密得到的 ZIP 与源夹具逐字节相同。浏览器用它验证成功打开后仍执行原件的编辑限制。

- `agile-schemes.json` 是 AES-128/SHA-1（Word 2010 默认）、AES-256/SHA-1、AES-192/SHA-256、AES-256/SHA-384 四种 Agile 组合的 EncryptionInfo 与 EncryptedPackage 流，由独立于本仓库的加密程序用同一测试密码封装 4200 字节的 `i % 251` 序列。

这些文件均为可分发的仓库测试资产。只有第一份的加密封装由 Word 生成。
