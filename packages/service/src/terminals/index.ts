// The host's terminals: the shells behind a conversation or a command, and who may see them.
export type { TerminalScope } from "./terminalHost.ts";
export type { ConversationTerminals } from "./terminalSessions.ts";
export {
  hostTerminalHost,
  openCommandTerminal,
  type TerminalHost,
  Terminals,
  terminalHandlers,
  terminalsLayer,
} from "./terminals.ts";
