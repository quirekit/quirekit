import { expect, it } from "vitest";
import { ownerEndpoint, validateOwnerClaim, validateOwnerLocation } from "./validation";

const claim = { ownerId: "worker-1", endpoint: "wss://collab.example/ws", schemaId: "classic@1", leaseMs: 30_000 };

it("accepts only credential-free socket endpoints and well-formed claims", () => {
  expect(ownerEndpoint("wss://collab.example/ws")).toBe("wss://collab.example/ws");
  for (const endpoint of ["https://collab.example", "wss://user:pass@collab.example", "wss://collab.example/?token=1", "wss://collab.example/#a"]) {
    expect(() => ownerEndpoint(endpoint)).toThrow(/endpoint/u);
  }
  expect(() => validateOwnerClaim("doc", claim)).not.toThrow();
  expect(() => validateOwnerClaim(" ", claim)).toThrow(/claim/u);
  expect(() => validateOwnerClaim("doc", { ...claim, ownerId: "has space" })).toThrow(/claim/u);
  expect(() => validateOwnerClaim("doc", { ...claim, leaseMs: 0 })).toThrow(/lease/u);
  expect(() => validateOwnerLocation({ ...claim, documentId: "doc", term: 0, expiresAt: 1 })).toThrow(/location/u);
});
