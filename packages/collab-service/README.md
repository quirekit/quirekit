# @quirekit/collab-service

English | [简体中文](./README.zh-CN.md)

General mechanisms for a collaboration server, independent of the synchronization algorithm: admission control, room ownership, log retention, canonical JSON, fragmented transport with limits, and presence leases. The `@quirekit/collab-linear` server is built on it.

## Install

```bash
npm install @quirekit/collab-service
```

## Usage

Usually it is not used directly: the WebSocket service of `@quirekit/collab-linear` already wires these mechanisms in. When running several nodes or replacing the transport, take what you need:

| Export | Purpose |
| --- | --- |
| `AdmissionController` | Limits the processing budget authenticated connections may take, per process |
| `RoomRegistry`, `RoomRuntime` | Manage open rooms and their lifecycle |
| `OwnerMonitor`, `validateOwnerClaim` and others | With several nodes, check and validate room ownership so two nodes never serve one room at once |
| `FragmentAssembler`, `writeFrames` | Send and reassemble large messages in fragments, within limits |
| `canonical`, `equal` and others | Canonical JSON: the same content always yields the same text |
| `PresenceLeases`, `RosterChannel` | Leases and roster broadcasts for online members and carets |
| `MemoryReceiptStore`, `watchDurableHead` | Submission receipts and durable progress |

```ts
import { canonical } from "@quirekit/collab-service";

const text = canonical({ b: 1, a: [2, 3] }); // key order does not change the result
```

## Notes

- This package provides mechanisms only; authentication, storage backends and deployment belong to the host.
- With several nodes, room ownership must be validated, or two nodes may write the same room at once.

## License

[MIT](./LICENSE.md); third-party notices are in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
