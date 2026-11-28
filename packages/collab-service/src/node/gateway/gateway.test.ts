import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket, type RawData } from "ws";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SocketConnection } from "./connection";
import { SocketGateway } from "./server";
import type { GatewayOptions } from "./types";

/** Test protocol: `{"join":"doc"}` authenticates into a room, anything else is echoed. */
class EchoConnection extends SocketConnection<unknown> {
  private room: string | undefined;

  /** @param data - Frame. @returns Completion. */
  protected async receive(data: RawData): Promise<void> {
    const input = JSON.parse(data.toString()) as { join?: string; wait?: number };
    if (input.join !== undefined) {
      if (!this.context.join(input.join)) { this.socket.close(1013, "Room full"); return; }
      this.room = input.join; this.authenticated(); await this.outbox.send({ joined: input.join }); return;
    }
    if (input.wait) await new Promise(resolve => setTimeout(resolve, input.wait));
    await this.outbox.send({ echo: input });
  }

  /** @returns Joined room. */
  protected release(): string | undefined { return this.room; }
}

const servers: Server[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map(server => new Promise(resolve => server.close(resolve)))); });

/** @param options - Gateway options overrides. @returns Gateway, registry stub and connect helper. */
async function start(options: Partial<GatewayOptions> = {}) {
  const registry = { acquire: vi.fn(async () => ({ release: vi.fn() })), sweep: vi.fn(), destroy: vi.fn(async () => undefined) };
  const gateway = new SocketGateway<EchoConnection, { release(): void }>({ acceptOrigin: origin => origin !== "https://evil.example", ...options },
    "test.v1", registry, (socket, _request, context, quotas) => new EchoConnection(socket, options, context, quotas));
  const server = createServer(); servers.push(server);
  server.on("upgrade", (request, socket, head) => { if (!gateway.handleUpgrade(request, socket, head)) socket.destroy(); });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  /** @param protocol - Offered subprotocol. @param origin - Origin header. @returns Open socket with collected messages and close code. */
  const connect = (protocol = "test.v1", origin = "https://app.example") => new Promise<{ socket: WebSocket; messages: unknown[]; closed: Promise<number> }>((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/collaboration`, protocol, { origin }), messages: unknown[] = [];
    const closed = new Promise<number>(done => socket.on("close", code => done(code)));
    socket.on("message", data => messages.push(JSON.parse(data.toString())));
    socket.on("open", () => resolve({ socket, messages, closed })); socket.on("error", reject);
  });
  return { gateway, registry, connect };
}

/** @param check - Condition. @returns Completion once it holds. */
async function until(check: () => boolean): Promise<void> {
  for (let index = 0; index < 200 && !check(); index++) await new Promise(resolve => setTimeout(resolve, 5));
  expect(check()).toBe(true);
}

describe("socket gateway", () => {
  it("refuses a wrong subprotocol or origin before upgrading", async () => {
    const { connect } = await start();
    await expect(connect("other.v1")).rejects.toThrow(/403/u);
    await expect(connect("test.v1", "https://evil.example")).rejects.toThrow(/403/u);
  });

  it("admits per-room connections up to the budget and counts them", async () => {
    const { gateway, connect } = await start({ maxConnectionsPerRoom: 1 });
    const first = await connect(); first.socket.send(JSON.stringify({ join: "doc" }));
    await until(() => first.messages.length === 1);
    const second = await connect(); second.socket.send(JSON.stringify({ join: "doc" }));
    expect(await second.closed).toBe(1013);
    expect(gateway.metrics).toMatchObject({ activeConnections: 1, openedConnections: 2 });
    first.socket.close(); await first.closed;
    await until(() => gateway.metrics.activeConnections === 0);
    const third = await connect(); third.socket.send(JSON.stringify({ join: "doc" }));
    await until(() => third.messages.length === 1); third.socket.close(); await third.closed;
  });

  it("closes on a burst over the input budget and on a missed handshake", async () => {
    const { gateway, connect } = await start({ maxRequests: 1, handshakeTimeoutMs: 100 });
    const busy = await connect();
    busy.socket.send(JSON.stringify({ join: "doc" }));
    await until(() => busy.messages.length === 1);
    busy.socket.send(JSON.stringify({ wait: 50 })); busy.socket.send(JSON.stringify({ wait: 50 }));
    expect(await busy.closed).toBe(1013);
    expect(gateway.metrics.limitedConnections).toBe(1);
    const silent = await connect();
    expect(await silent.closed).toBe(1008);
  });

  it("stops admission, closes sockets and drains the registry on close", async () => {
    const { gateway, registry, connect } = await start();
    const open = await connect();
    await gateway.close();
    expect(await open.closed).toBe(1006);
    expect(registry.destroy).toHaveBeenCalledOnce(); expect(gateway.accepting).toBe(false);
    await expect(gateway.withRoom("doc", () => 1)).rejects.toThrow(/stopped/u);
  });
});
