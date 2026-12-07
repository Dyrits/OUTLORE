import type { BillingKind, TokenUsage } from "@outlore/contracts";
import { Option, Schema } from "effect";
import { type BackgroundTask, fieldOf, numberFieldOf, textFieldOf } from "../core/index.ts";

const decodeContent = Schema.decodeUnknownOption(Schema.Array(Schema.Unknown));
const decodeToolUse = Schema.decodeUnknownOption(
  Schema.Struct({
    id: Schema.String,
    input: Schema.optional(Schema.Unknown),
    name: Schema.String,
    type: Schema.Literal("tool_use"),
  }),
);

/** The model that wrote a message, or null when none is named; Claude Code's own placeholder `<synthetic>` names none. */
export const reportedModelOf = (message: unknown): string | null => {
  const model = textFieldOf(message, "model");
  return model === null || model.startsWith("<") ? null : model;
};

/**
 * How a Claude Code process was billed, from the `apiKeySource` of its init event: `none` is the subscription
 * sign-in, any other source is an API key, and an event without the field says nothing. Unprobed live (backlog,
 * Consumption and cost, build order).
 */
export const billingOf = (event: unknown, previous: BillingKind): BillingKind => {
  const source = textFieldOf(event, "apiKeySource");
  return source === null ? previous : source === "none" ? "Subscription" : "ApiKey";
};

/**
 * Why Claude Code's init event says the thread-tools server did not load, or null when it did or the event says
 * nothing: `mcp_servers` lists each server with a status, `failed` for one that could not start (live probe of
 * 2026-11-16, Claude Code 2.1.325: `{ name, status: "failed", source: "dynamic" }`). A `pending` server may still
 * connect, so only `failed` fails the turn (tool-and-skill-loading).
 */
export const toolServerFailureOf = (event: unknown, serverName: string): string | null => {
  const servers = fieldOf(event, "mcp_servers");
  if (!Array.isArray(servers)) return null;
  const own = servers.find((server) => textFieldOf(server, "name") === serverName);
  return own !== undefined && textFieldOf(own, "status") === "failed"
    ? `Outlore's thread tools did not load: Claude Code reports its server "${serverName}" as failed. Retry once it can start.`
    : null;
};

/** Token usage decoded from a Claude Code stream event or message, or null when absent. */
export const usageOf = (usage: unknown): TokenUsage | null =>
  usage === undefined || usage === null
    ? null
    : {
        cacheCreation: numberFieldOf(usage, "cache_creation_input_tokens"),
        cacheRead: numberFieldOf(usage, "cache_read_input_tokens"),
        input: numberFieldOf(usage, "input_tokens"),
        output: numberFieldOf(usage, "output_tokens"),
      };

/** Plain text blocks joined from a Claude Code assistant message's content. */
export const textOf = (content: unknown) =>
  Array.isArray(content)
    ? content
        .filter((block) => textFieldOf(block, "type") === "text")
        .map((block) => textFieldOf(block, "text") ?? "")
        .join("")
    : "";

/** The valid tool calls in complete Claude assistant content; unrelated and malformed blocks are ignored. */
export const toolCallsOf = (content: unknown) =>
  Option.getOrElse(decodeContent(content), () => []).flatMap((block) =>
    Option.match(decodeToolUse(block), {
      onNone: () => [],
      onSome: ({ id, input, name }) => [{ id, input, toolName: name }],
    }),
  );

/** Why a turn's error result failed it, from the fields Claude Code reports. */
export const failureReasonOf = (event: unknown, reportedError: string | null) => {
  const result = textFieldOf(event, "result");
  const errors = fieldOf(event, "errors");
  return (
    reportedError ??
    (result !== null && result !== "" ? result : null) ??
    (Array.isArray(errors) ? errors.join("; ") : null) ??
    `Claude Code reported ${textFieldOf(event, "subtype") ?? "an error"}.`
  );
};

/**
 * The context window a result reports for the model that ran the turn: `modelUsage` names each model the turn used,
 * with its `contextWindow` (Claude Code's result event, read in its 2.1.323 build's schema; not probed live). The entry
 * of the model that wrote the replies is taken; with none named, or none matching, the entry used most. Null when the
 * result reports none, which keeps the fallback.
 */
export const reportedWindowOf = (modelUsage: unknown, replyModel: string | null): number | null => {
  if (typeof modelUsage !== "object" || modelUsage === null) return null;
  const entries = Object.entries(modelUsage).flatMap(([model, entry]) => {
    const window = numberFieldOf(entry, "contextWindow");
    return window > 0
      ? [{ model, used: numberFieldOf(entry, "inputTokens") + numberFieldOf(entry, "outputTokens"), window }]
      : [];
  });
  const own = entries.find((entry) => entry.model === replyModel);
  if (own !== undefined) return own.window;
  return entries.toSorted((current, next) => next.used - current.used)[0]?.window ?? null;
};

/**
 * The line a `compact_boundary` system event leaves in the thread, or null for any other event: Claude Code compacted the
 * conversation, on its own or at the owner's `/compact`, and says how many tokens it held before and after.
 */
export const compactionNoticeOf = (event: unknown): string | null => {
  if (textFieldOf(event, "type") !== "system" || textFieldOf(event, "subtype") !== "compact_boundary") return null;
  const metadata = fieldOf(event, "compact_metadata");
  const trigger = textFieldOf(metadata, "trigger") === "manual" ? "at your request" : "automatically";
  const before = numberFieldOf(metadata, "pre_tokens");
  const after = numberFieldOf(metadata, "post_tokens");
  const sizes =
    before > 0
      ? `, from ${before.toLocaleString("en-US")} tokens${after > 0 ? ` to ${after.toLocaleString("en-US")}` : ""}`
      : "";
  return `Context compacted ${trigger}${sizes}.`;
};

/**
 * The line a `task_notification` system event leaves in the thread, or null for any other event: a command or task that
 * ran in the background ended, which wakes Claude Code, and its own summary says which and how it ended.
 */
export const backgroundTaskNoticeOf = (event: unknown): string | null => {
  if (textFieldOf(event, "type") !== "system" || textFieldOf(event, "subtype") !== "task_notification") return null;
  const summary = textFieldOf(event, "summary")?.trim();
  return summary === undefined || summary === "" ? "A background task ended." : summary;
};

/** Per-process state for Claude Code background tasks (probe of 2026-12-07, Claude Code 2.1.330). */
export type ClaudeBackgroundState = {
  hasBackgroundWake: boolean;
  readonly taskCommands: Map<string, string>;
  tasks: ReadonlyArray<BackgroundTask>;
  readonly toolCommands: Map<string, string>;
};

/** Creates empty per-process background task tracking state for a new Claude Code process. */
export const makeClaudeBackgroundState = (): ClaudeBackgroundState => ({
  hasBackgroundWake: false,
  taskCommands: new Map(),
  tasks: [],
  toolCommands: new Map(),
});

/** Decodes `background_tasks_changed.tasks` using any command linked from `task_started.tool_use_id`; running output is absent in Claude Code 2.1.330. */
export const backgroundTasksOf = (
  event: unknown,
  taskCommands: ReadonlyMap<string, string>,
): ReadonlyArray<BackgroundTask> => {
  const raw = fieldOf(event, "tasks");
  if (!Array.isArray(raw)) return [];
  const list: Array<BackgroundTask> = [];
  for (const entry of raw) {
    const id = textFieldOf(entry, "task_id");
    if (id === null || id === "") continue;
    list.push({
      command: taskCommands.get(id) ?? null,
      description: textFieldOf(entry, "description") ?? "",
      id,
      kind: textFieldOf(entry, "task_type") ?? "",
      output: null,
    });
  }
  return list;
};

/** Updates per-process background task tracking from one Claude Code stream-json message; reports whether tasks changed or a wake arrived. */
export const observeClaudeBackground = (state: ClaudeBackgroundState, message: unknown): "none" | "tasks" | "wake" => {
  const type = textFieldOf(message, "type");
  if (type === "assistant") {
    const content = fieldOf(fieldOf(message, "message"), "content");
    for (const call of toolCallsOf(content)) {
      const command = textFieldOf(call.input, "command");
      if (command !== null && command.trim() !== "") state.toolCommands.set(call.id, command);
    }
    return "none";
  }
  if (type !== "system") return "none";
  const subtype = textFieldOf(message, "subtype");
  if (subtype === "background_tasks_changed") {
    const next = backgroundTasksOf(message, state.taskCommands);
    const activeIds = new Set(next.map((task) => task.id));
    for (const taskId of state.taskCommands.keys()) {
      if (!activeIds.has(taskId)) state.taskCommands.delete(taskId);
    }
    state.tasks = next;
    return "tasks";
  }
  if (subtype === "task_started") {
    const taskId = textFieldOf(message, "task_id");
    const toolUseId = textFieldOf(message, "tool_use_id");
    if (taskId === null || toolUseId === null) return "none";
    const command = state.toolCommands.get(toolUseId);
    if (command === undefined) return "none";
    state.taskCommands.set(taskId, command);
    let isUpdated = false;
    state.tasks = state.tasks.map((task) => {
      if (task.id !== taskId || task.command === command) return task;
      isUpdated = true;
      return { ...task, command };
    });
    return isUpdated ? "tasks" : "none";
  }
  if (subtype === "task_notification") {
    state.hasBackgroundWake = true;
    return "wake";
  }
  return "none";
};
