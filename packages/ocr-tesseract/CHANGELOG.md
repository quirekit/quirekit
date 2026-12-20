# @quirekit/ocr-tesseract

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
