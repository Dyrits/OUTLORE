import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { waitForServicePort } from "../src/serviceStart.ts";

describe("waiting for the service to start", () => {
  it("resolves the port the service says it listens on", async () => {
    const service = new EventEmitter();
    const port = waitForServicePort(service);
    service.emit("message", { type: "updater" });
    service.emit("message", { port: 4321, type: "ready" });
    expect(await port).toBe(4321);
  });

  it("rejects with the service's own words when it fails before it is ready", async () => {
    const service = new EventEmitter();
    const port = waitForServicePort(service);
    service.emit("message", { message: "This data folder was last opened by a newer Outlore.", type: "failed" });
    service.emit("exit", 1);
    await expect(port).rejects.toThrow("This data folder was last opened by a newer Outlore.");
  });

  it("rejects with the exit code when the service said nothing", async () => {
    const service = new EventEmitter();
    const port = waitForServicePort(service);
    service.emit("exit", 9);
    await expect(port).rejects.toThrow("The service exited with code 9");
  });
});
