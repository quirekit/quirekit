# @quirekit/collab-rules

English | [简体中文](./README.zh-CN.md)

Assembles the collaboration rules that feature packages declare through `addCollabRules()` into the runtime the `@quirekit/collab-linear` server uses: validation, repair, reconciliation, the compatibility list, refusal reasons and collaboration-record classification all come from the same editor extensions, so the server and the editor never keep separate copies.

## Install

```bash
npm install @quirekit/collab-rules @quirekit/collab-linear
```

## Usage

On the server, create an editor (usually not mounted) with the same extensions as the clients and pass it to `createCollabRuntime()`:

```ts
import { createCollabRuntime } from "@quirekit/collab-rules";

const runtime = createCollabRuntime(roomEditor);
// pass runtime.authority to the room, and runtime.compat to the room and the client sessions
```

| Field | Content |
| --- | --- |
| `authority` | The room's validation, repair and reconciliation rules, and the feature plugins that run on the server |
| `compat` | Compatibility list: protocol version and each feature's rule version; clients and the room must match |
| `reasons` | Every refusal reason code the rules declare |
| `classify` | Functions that classify changes into collaboration records |
| `undeclaredRoots`, `undeclaredPlugins` | Document attributes and plugins without a declared collaboration strategy, for finding omissions |

Use `assembleCollabRules(extensions)` when only the rules are needed.

## Notes

- One document attribute cannot be declared with two strategies; assembly fails immediately.
- A non-empty `undeclaredRoots` or `undeclaredPlugins` means some feature has not declared its rules; add them before going to production.
- Rules travel with feature packages: the extensions in use decide which rules are assembled. This package ships no feature rules of its own.

## License

[MIT](./LICENSE.md); third-party notices are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
