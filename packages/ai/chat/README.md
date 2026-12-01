# @quirekit/ai-chat

English | [简体中文](./README.zh-CN.md)

An AI chat interface with conversation state, messages, model selection, execution progress and edit review. It can connect to different document editors.

## Installation

```bash
npm install @quirekit/ai-chat
```

The consuming project also needs: `vue` (^3.5.0).

## Usage

Create a conversation with `createAiChatController()` and mount its interface with `mountAiChatWorkspace()`. Supply a responder for model requests. The creator manages conversation and view lifetimes separately.

During generation, call `controller.enqueue()` to queue the current draft. Acceptance captures the document selection, model and write policy. Read pending entries from `getSnapshot().queued` and use `withdrawQueued(id)` to retrieve the original text. Requests run in order after a successful turn. A stop or failure pauses the queue until `resumeQueue()`. Resetting or destroying the controller releases unsent requests.

Pass `layouts` and `onLayoutChange` when mounting to offer the wide and full-page layouts: the workspace arranges only its inside (the conversation list stays beside the transcript in both), the host decides how large the panel is and where the document goes, then reports the layout with `update({ layout })`. The composer takes images and text files; images go only to models whose `capabilities.vision` is true, and other models ask the person to switch models or remove the images. `startPage` sets the greeting, task buttons and template library of an empty conversation.

## Things to know

- For a complete product setup, start with Classic AI or Md Editor AI. Installing this package does not configure a working model by itself.

## Related documentation

- [Related integration](../assistant/README.md)
- [Markdown editor AI](../../md-editor/ai/README.md)

## License

[MIT](./LICENSE.md). Third-party notices: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
