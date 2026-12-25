import { readFileSummary } from "@outlore/contracts";
import { fieldOf, textFieldOf } from "../core/index.ts";

/**
 * Whether a target, such as a command, is the exact action a standing permission was saved for. A saved pattern is the
 * literal target the owner was shown (CHG-0208 audit, SA-10): a `*` in it is an ordinary character, never a wildcard.
 */
export const matchesPattern = (pattern: string, target: string) => {
  const trimmed = pattern.trim();
  return trimmed.length >= 2 && trimmed === target.trim();
};

/** Each harness tool's plain action, and whether it changes files with the harness's own tool, outside any command sandbox. */
const toolFacts: Record<string, { action: string; canWriteFiles: boolean }> = {
  Bash: { action: "Run a command", canWriteFiles: false },
  Edit: { action: "Change a file", canWriteFiles: true },
  MultiEdit: { action: "Change a file", canWriteFiles: true },
  NotebookEdit: { action: "Change a notebook", canWriteFiles: true },
  Read: { action: readFileSummary, canWriteFiles: false },
  WebFetch: { action: "Open a web page", canWriteFiles: false },
  WebSearch: { action: "Search the web", canWriteFiles: false },
  Write: { action: "Write a file", canWriteFiles: true },
};

/** Claude Code's own reason for a tool call, without its final period, or null when it gives none. */
export const reasonOf = (input: unknown) => {
  const reason = textFieldOf(input, "description")?.trim().replace(/\.$/, "") ?? "";
  return reason === "" ? null : reason;
};

/** The kind of a harness tool call in plain words, such as "Run a command". */
export const plainActionOf = (toolName: string) =>
  Object.hasOwn(toolFacts, toolName) ? (toolFacts[toolName]?.action ?? toolName) : `Use ${toolName}`;

// A whole command that is one shell's `-c` script in one pair of quotes, as Codex escalates it
// (`/bin/zsh -lc 'git push origin main'`, probed live on 2026-11-08). A quote inside the script does not match,
// so nothing chained after the closing quote is dropped.
const shellScript = /^(?:\S*\/)?(?:ba|z|da|k|fi)?sh\s+(?:-\w+\s+)*-\w*c\w*\s+(?:'([^']*)'|"([^"\\$`]*)")$/;

/** A command without the shell script wrapper around it, so an allowance or pattern for the command applies. */
const unwrappedOf = (command: string) => {
  const match = shellScript.exec(command.trim());
  return match === null ? command : (match[1] ?? match[2] ?? command);
};

/** The files a multi-file edit lists in `file_paths`, as OpenCode's prompts carry them (openCodePrompts.ts). */
const listedFilesOf = (input: unknown) => {
  const listed = fieldOf(input, "file_paths");
  return Array.isArray(listed)
    ? listed.filter((path): path is string => typeof path === "string" && path.trim() !== "").map((path) => path.trim())
    : [];
};

/**
 * The exact target of a harness tool call: the command for Bash, unwrapped from a shell's `-c` script, else the
 * tool and its file, address, or input.
 */
export const targetOf = (toolName: string, input: unknown) => {
  if (toolName === "Bash") return unwrappedOf(textFieldOf(input, "command") ?? "");
  // A multi-file edit names every file, so a permission saved for some of them never covers it (action-approval).
  const subject =
    (listedFilesOf(input).length === 0 ? null : changedFilesOf(input).join(", ")) ??
    textFieldOf(input, "file_path") ??
    textFieldOf(input, "notebook_path") ??
    textFieldOf(input, "url") ??
    textFieldOf(input, "query") ??
    JSON.stringify(input);
  return `${toolName} ${subject}`;
};

// Sandbox-first autonomy (CHG-0208): no command is judged by its words. What asks is decided by where an action runs:
// leaving an active sandbox, or running where none protects the computer. These capabilities name what such a
// question allows, and a standing permission of one covers only actions needing that same capability.

/** What a harness action needs beyond its sandbox, as its question names it and Always allow saves it. */
export const capabilities = {
  /** A file change outside the thread's folder made by the harness itself, which no sandbox confines. */
  fileOutsideWorkspace: "Change a file outside the workspace",
  /** A command that leaves its harness's active sandbox (Claude Code's `dangerouslyDisableSandbox`, Codex's escalation). */
  outsideSandbox: "Run outside the sandbox",
  /** Any action of a harness that runs with no enforced sandbox here. */
  unsandboxed: "Run without a sandbox",
  /**
   * One tool of a connector that is not read-only (connectors specification, Asking). Its pattern is the connector's id,
   * a `/` and the tool's exact name, so a permission for one tool never covers another, nor a command.
   */
  useConnectorTool: "Use a connector's tool",
  /** Codex's request to widen its sandbox for the turn. */
  widenSandbox: "Widen the sandbox",
} as const;

/** The name of one capability a harness prompt may need. */
export type Capability = (typeof capabilities)[keyof typeof capabilities];

/** What each capability lets an action do, in plain words, after its reason in the question. */
export const consequences = {
  [capabilities.outsideSandbox]:
    "This runs outside the sandbox, with your full access to this computer's files and programs.",
  [capabilities.fileOutsideWorkspace]:
    "This changes a file outside the workspace that other programs on this computer may rely on.",
  [capabilities.widenSandbox]: "This widens what the sandbox allows for the rest of the turn.",
  [capabilities.unsandboxed]: "No sandbox protects this computer here, so this runs with your full access.",
  [capabilities.useConnectorTool]:
    "This uses a connected service or app with your sign-in, and can change things there or reach other people.",
} as const satisfies Record<Capability, string>;

const capabilityNames = new Set<string>(Object.values(capabilities));

/**
 * The capability a standing permission's sentence names, or null for an ordinary action: a permission covers only
 * actions needing its own capability, so one saved for an ordinary command never covers that command's escape.
 */
export const kindOfPermission = (sentence: string) => (capabilityNames.has(sentence) ? sentence : null);

// The harness tools that change files themselves, outside any command sandbox.
/** Whether a harness tool call changes files with the harness's own tool rather than a command. */
export const isFileWriting = (toolName: string) => toolFacts[toolName]?.canWriteFiles === true;

const pathFieldOf = (input: unknown) =>
  textFieldOf(input, "file_path") ?? textFieldOf(input, "notebook_path") ?? textFieldOf(input, "path");

/**
 * The files a file-writing call names. Codex lists several in one field joined by ", " (codex.ts), so the field is
 * split: a path holding ", " itself splits into parts that are each checked, which can only make it ask. OpenCode
 * lists every file of a multi-file edit in `file_paths`, and each of those is checked too.
 */
export const changedFilesOf = (input: unknown) => {
  const named = (pathFieldOf(input) ?? "")
    .split(", ")
    .map((path) => path.trim())
    .filter((path) => path !== "");
  return [...new Set([...named, ...listedFilesOf(input)])];
};
