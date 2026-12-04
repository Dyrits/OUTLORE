import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync } from "node:fs";
import { createServer, type RequestListener, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const servers: Server[] = [];

/** Starts a local server for a stand-in GitHub and gives its address. */
export const serve = async (listener: RequestListener) => {
  const server = createServer(listener);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return `http://127.0.0.1:${typeof address === "object" && address !== null ? address.port : 0}`;
};

/** Stops every server started since the last call. */
export const closeServers = () => {
  for (const server of servers.splice(0)) server.close();
};

/** The content of a stand-in disk image. */
export const disk = Buffer.from("a disk image".repeat(1000));

/** The SHA-512 of a file as a release's checksums spell it. */
export const hashOf = (content: Buffer) => createHash("sha512").update(content).digest("hex");

/** A throwaway Applications folder holding an installed app, and a folder for downloads. */
export const installation = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "outlore-mac-updater-")));
  mkdirSync(join(root, "Applications", "Outlore.app"), { recursive: true });
  return { bundle: join(root, "Applications", "Outlore.app"), folder: join(root, "updates"), root };
};
