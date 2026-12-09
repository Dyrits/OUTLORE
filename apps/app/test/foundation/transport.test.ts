import { describe, expect, it } from "vitest";
import { deferredTransport, type OpenTransport } from "../../src/foundation/transport";

// A transport whose address is known only later, as the desktop's loopback endpoint (realm-workspaces task 55).

const handlersInto = (events: string[]) => ({
  onClose: (code: number) => events.push(`close ${code}`),
  onError: () => events.push("error"),
  onOpen: () => events.push("open"),
  onText: (data: unknown) => events.push(`text ${String(data)}`),
});

const recording =
  (sent: string[], closed: string[]): OpenTransport =>
  (handlers) => {
    queueMicrotask(handlers.onOpen);
    return { close: () => closed.push("closed"), isOpen: true, send: (text) => sent.push(text) };
  };

describe("a transport opened once its address is known", () => {
  it("opens the inner transport when the address arrives and passes everything through", async () => {
    const events: string[] = [];
    const sent: string[] = [];
    const transport = deferredTransport(Promise.resolve(recording(sent, [])))(handlersInto(events));
    expect(transport.isOpen).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual(["open"]);
    expect(transport.isOpen).toBe(true);
    transport.send("hello");
    expect(sent).toEqual(["hello"]);
  });

  it("opens nothing when closed before the address arrives", async () => {
    const closed: string[] = [];
    const events: string[] = [];
    const transport = deferredTransport(Promise.resolve(recording([], closed)))(handlersInto(events));
    transport.close();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual([]);
    expect(closed).toEqual([]);
  });

  it("closes with 4000 when the address cannot be had, so the link tries again later", async () => {
    const events: string[] = [];
    deferredTransport(Promise.reject(new Error("No desktop")))(handlersInto(events));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toEqual(["close 4000"]);
  });
});
