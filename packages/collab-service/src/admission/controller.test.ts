import { expect, it } from "vitest";
import { AdmissionController } from "./controller";

it("keeps one actor's budget across connections and late captured work while another actor progresses", () => {
  const quotas = new AdmissionController({ connectionsPerActor: 2, requestsPerActor: 1, requestsPerTenant: 2, bytesPerActor: 50 });
  const a = quotas.connect("tenant", "alice")!, a2 = quotas.connect("tenant", "alice")!, b = quotas.connect("tenant", "bob")!;
  const release = a.request(20)!; expect(a2.request(10)).toBeNull();
  const other = b.request(20)!; expect(other).toBeTypeOf("function");
  a.release(); a2.release(); expect(quotas.metrics).toMatchObject({ actors: 2, pending: 2, pendingBytes: 40 });
  const reopened = quotas.connect("tenant", "alice")!; expect(reopened.request(10)).toBeNull();
  release(); release(); expect(reopened.request(60)).toBeNull();
  const next = reopened.request(30)!; expect(next).toBeTypeOf("function"); next(); other(); b.release(); reopened.release();
  expect(quotas.metrics).toMatchObject({ tenants: 0, actors: 0, pending: 0, pendingBytes: 0 });
});

it("bounds distinct keys and cleans only exact closed leases", () => {
  const quotas = new AdmissionController({ maxTenants: 1, maxActors: 1, connectionsPerActor: 1 });
  const a = quotas.connect("tenant", "alice")!;
  expect(quotas.connect("other", "alice")).toBeNull(); expect(quotas.connect("tenant", "bob")).toBeNull(); expect(quotas.connect("tenant", "alice")).toBeNull();
  a.release(); a.release(); expect(a.request(10)).toBeNull();
  const fresh = quotas.connect("tenant", "alice")!; a.release(); const release = fresh.request(10)!;
  expect(release).toBeTypeOf("function"); release(); fresh.release();
  expect(quotas.metrics).toMatchObject({ tenants: 0, actors: 0, pending: 0, pendingBytes: 0 });
});
