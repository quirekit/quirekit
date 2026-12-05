# 第三方声明 / Third-party notices

QuireKit 的分层授权只适用于相应权利人有权授权的原创部分，不替代或限制以下上游
材料的授权。独立第三方依赖及资源还可能有其自己的许可，分发包含它们的产物时必须
继续履行相关义务。本文件不声称是全部运行时依赖或所有构建产物的完整 SBOM。

The project license does not replace or restrict the licenses of upstream code.
Third-party dependencies and resources retain their own terms. This file covers
recorded upstream foundations and is not a complete dependency or artifact SBOM.
A license below applies to its identified material, not to all QuireKit code.

## QuireKit 原创部分 / Original work

Copyright (c) 2026 Wang Yishuai (王一帅), 上海轻书远行信息科技有限公司 and QuireKit contributors

QuireKit 原创部分按包分为两层：MIT 开源包，以及 QuireKit 商业组件。每个包的许可以其
包内 `LICENSE.md` 为准。以下第三方材料继续遵循其原有许可，不受上述任何一层影响。

QuireKit original work is licensed per package in two tiers: MIT and the QuireKit
Commercial License. Each package's `LICENSE.md` is authoritative. Third-party
materials below retain their own terms regardless of tier.

## ProseMirror

The vendored ProseMirror packages retain their original MIT license files.
The following notices cover the respective upstream portions, including when
those portions are incorporated into a derived or bundled artifact.

### @quirekit/pm-collab, @quirekit/pm-commands, @quirekit/pm-decoration, @quirekit/pm-gapcursor, @quirekit/pm-history, @quirekit/pm-inputrules, @quirekit/pm-keymap, @quirekit/pm-model, @quirekit/pm-schema-list, @quirekit/pm-state, @quirekit/pm-transform, @quirekit/pm-view

Copyright (C) 2015-2017 by Marijn Haverbeke <marijn@haverbeke.berlin> and others

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

## Tiptap

Upstream: https://github.com/ueberdosis/tiptap

The following notice applies to Tiptap-derived portions of the compatibility
layer and extensions, where present. It does not relicense QuireKit additions.

MIT License

Copyright (c) 2025, Tiptap GmbH

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## bidi-js

Upstream: https://github.com/lojjic/bidi-js

The renderer uses bidi-js; its code retains the following license.

Copyright (c) 2021 Jason Johnston

MIT License

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Fonts and other resources

The font-pack wrapper has its own MIT license. Distributed font assets retain
their individual OFL or other license files under the font package's licenses
and dist/licenses directories. The wrapper license does not replace font terms.
Local system fonts served by development tooling receive no new redistribution
rights. Other dependencies, bundled resources and license comments retain their
own notices; those obligations must be checked against the actual artifact.

## RevoGrid Community

The optional chart data editor loads `@revolist/revogrid` 4.28.2, MIT licensed.
Upstream: https://github.com/revolist/revogrid

Copyright (c) 2024 Revolist OU

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

<!-- 本包附加声明 / Package-specific notices -->

## Legacy Word storage reader and DOCX packager

The runtime is independently written QuireKit code using the public MS-CFB, MS-DOC,
and OOXML/OPC specifications. Apache POI is used only by separate development
reference tooling; neither its Java implementation nor third-party DOC samples
are included in this package. The MIT `@quirekit/lit-docx-contract` package is
used only for types. Standard `.doc` to `.docx` conversion works out of the box
using the built-in `fflate` packager; optional external DOCX runtimes (such as
`@quirekit/lit-docx` for LitAST parsing) are explicitly injected by the host and
retain their own license; this package does not relicense them.

运行时依据公开 MS-CFB / MS-DOC 与 OOXML/OPC 格式规范独立实现。Apache POI 只用于单独的开发期对照工具；
其 Java 实现和第三方 DOC 样本均不包含在本包中。MIT 的 `lit-docx-contract` 仅作类型依赖；
标准 `.doc` 转 `.docx` 由内置 `fflate` 打包器开箱完成，可选的外部 DOCX 运行时（如用于 LitAST 解析的
`@quirekit/lit-docx`）由宿主显式注入并沿用其自身许可，本包不改变其授权。


## fflate

The conversion bundle includes fflate 0.8.3 for bounded zlib decoding of OfficeArt metafiles and deterministic `.docx` ZIP packaging.
Upstream https://github.com/101arrowz/fflate

转换产物包含 fflate 0.8.3，用于有界解码 OfficeArt 元文件的 zlib 数据及确定性 `.docx` ZIP 打包。

MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Password-encrypted OOXML

The `/open` entry uses saxes 5.0.1 (ISC) for XML namespaces, @noble/ciphers 1.3.0 (MIT) for AES-CBC and @noble/hashes 1.8.0 (MIT) for SHA-512 and HMAC. These external packages retain their respective license files.

`/open` 使用 saxes 5.0.1（ISC）读取 XML 命名空间，使用 @noble/ciphers 1.3.0（MIT）执行 AES-CBC，使用 @noble/hashes 1.8.0（MIT）执行 SHA-512 与 HMAC。各依赖随包保留其许可。

The Office encryption writer uses SheetJS `cfb` 1.2.2 to package the encrypted streams. `cfb` and its `adler-32` 1.3.1 and `crc-32` 1.2.2 dependencies are licensed under Apache-2.0. The QuireKit reader continues to validate incoming CFB files.

Office 加密写出使用 SheetJS `cfb` 1.2.2 封装密文流。`cfb` 及其依赖 `adler-32` 1.3.1 和 `crc-32` 1.2.2 采用 Apache-2.0。输入文件由 QuireKit 的 CFB 读取器校验。
