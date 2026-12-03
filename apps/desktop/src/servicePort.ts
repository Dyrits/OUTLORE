import { isRecord } from "../../../packages/contracts/src/objects.ts";

// The service's start as the main process hears it: `{ type: "ready", port }` once it listens, or `{ type: "failed", message }` before it exits without ever listening, such as for a store it refuses to open.

/** The part of the service's process its start is read from. */
export interface StartingService {
  on(event: "message", listener: (message: unknown) => void): unknown;
  once(event: "exit", listener: (code: number) => void): unknown;
}

/** Resolves the port the starting service listens on, and rejects when it exits first, with its own words when it gave any and else its exit code. */
export const waitForServicePort = (service: StartingService) =>
  new Promise<number>((resolve, reject) => {
    let failure: string | null = null;
    service.once("exit", (code) => reject(new Error(failure ?? `The service exited with code ${code}`)));
    service.on("message", (message) => {
      if (!isRecord(message)) return;
      if (message.type === "ready" && typeof message.port === "number") resolve(message.port);
      if (message.type === "failed" && typeof message.message === "string") failure = message.message;
    });
  });
