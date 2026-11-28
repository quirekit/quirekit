# @quirekit/collab-contract

English | [简体中文](./README.zh-CN.md)

Types that feature packages use to declare their collaboration rules: implement `addCollabRules()` on an extension to say how concurrent changes combine and which changes the server rejects or repairs. Types only, no runtime code.

## Install

```bash
npm install @quirekit/collab-contract
```

## Usage

Importing this package adds `addCollabRules()` to the extension, node and mark configurations of `@quirekit/core`. It returns a list of rules, each told apart by its `kind`.

```ts
import type {} from "@quirekit/collab-contract";
import { Extension } from "@quirekit/core";

export const Settings = Extension.create({
  name: "settings",
  addCollabRules() {
    return [
      { kind: "version", version: "1" },
      { kind: "root", attribute: "settings", strategy: "merge" }
    ];
  }
});
```

| `kind` | What it declares |
| --- | --- |
| `version` | Version of the feature's rules; bump it whenever the rules or server plugins change behavior |
| `root` | How concurrent writes of a document attribute combine: `merge` merges its fields, `checked` refuses a write that did not see a concurrent one |
| `keyed` | Arrays inside a document attribute that merge by id |
| `checked` | A whole-block object such as a whiteboard, written as one unit by version; a write based on an older version is refused |
| `node` | A check, and optionally a repair, of every node of one type |
| `diagnostics` | A document scan: a change must not add findings, while problems the document already had are tolerated |
| `validator` / `repairer` | A whole-document check and repair; the check may read the authenticated actor |
| `reconciler` | A correction of concurrent changes, such as two people taking the same new identity |
| `record` | Recognizes the feature's changes for collaboration records |
| `server-plugin` | The role of one of the feature's editor plugins on the server: `normalize`, `guard`, or `client` for plugins that run only in editors |

## Notes

- A document attribute nothing declares is `checked`; one attribute cannot be declared with two strategies.
- Normalizing plugins that run on the server must be idempotent, and guards judge only document state. Permissions reach the server through a `validator` that reads the actor.
- This package only describes rules. A collaboration runtime collects and assembles them, and editors and the server must use the same extensions.

## License

[MIT](./LICENSE.md); third-party notices are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
