# @quirekit/ocr

## 0.5.4

## 0.5.3

## 0.5.2

## 0.5.1

## 0.5.0

### Patch Changes

- Allow hosts to offer a choice of vision and local recognition for explicit PDF and OFD OCR actions. The demos prefer a compatible vision model, require confirmation before sending page images, and keep local OCR available.

  PDF 和 OFD 的主动文字识别支持选择视觉模型或本地引擎。演示应用优先提供可用视觉模型，发送页面图像前需用户确认，也可使用本地识别。

## 0.4.0

## 0.3.3

### Patch Changes

- Add optional recognition sessions that reuse one engine across pages and release it when the caller closes or cancels the session.

  新增可选的连续识别会话，在逐页处理时复用一个识别引擎，并在调用方关闭或取消会话时释放资源。

## 0.3.2

## 0.3.1

## 0.3.0

## 0.2.1

## 0.2.0

### Patch Changes

- Add versioned OCR data and a replaceable provider interface. The OFD workspace can recognize a page using a locally hosted Tesseract browser worker.

  新增带版本号的 OCR 数据格式和可替换的识别接口。OFD 工作台可通过本地资源加载 Tesseract 浏览器 Worker，识别指定页面的文字。
