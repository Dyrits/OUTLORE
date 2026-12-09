// What a browser needs from the relay package: the client's connection and the close codes, with nothing that needs
// Node (no `ws`, no server). The app imports this entry, never the package's main one.
export { type ClientConnection, connectClient } from "./client.ts";
export { watchKeepAliveMillis } from "./keepAlive.ts";
export { closeCodes, readClosingFrame } from "./roomFrames.ts";
export { ConnectFailure } from "./socket.ts";
