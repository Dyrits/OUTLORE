import { Effect } from "effect";
import { SqlClient } from "effect/sql";
import { HarnessTools, harnessFacts, harnessLabels, type Runner } from "../harness/index.ts";
import { configDirectoryOf } from "./accounts.ts";
import { AccountsRoot } from "./accountsRoot.ts";
import { isNotBeingDeletedOf } from "./questVisibility.ts";

// Whether a runner reads images (message-attachments): the service refuses a message with images for one that
// does not, instead of letting the harness drop them without a word.

/**
 * Why the runner cannot read images, or null when it can or nothing says it cannot.
 * Reads image support from `harnessFacts`: unsupported harnesses refuse at once, per-model harnesses check the model's own `inputsImages` flag, and supported harnesses allow it.
 */
export const imageRefusalOf = Effect.fnUntraced(function* (runner: Pick<Runner, "accountId" | "harness" | "model">) {
  const support = harnessFacts[runner.harness].imageInput;
  const label = harnessLabels[runner.harness];
  if (support === "Unsupported")
    return `${label} cannot read images yet. Choose a Companion that can, or send the message without them.`;
  if (support === "Supported") return null;
  const tools = yield* HarnessTools;
  const accountsRoot = yield* AccountsRoot;
  const models = yield* tools.listModels(runner.harness, configDirectoryOf(accountsRoot, runner.accountId));
  const model = runner.model === "default" ? models[0] : models.find((option) => option.id === runner.model);
  return model?.inputsImages === false
    ? `${label} ${model.label} cannot read images. Choose a Companion that can, or send the message without them.`
    : null;
});

/** The runner of a thread, or null when the thread is gone. */
export const readThreadRunner = Effect.fnUntraced(function* (threadId: string) {
  const sql = yield* SqlClient.SqlClient;
  const [row] = yield* sql<
    Pick<Runner, "accountId" | "harness" | "model">
  >`SELECT account_id AS accountId, harness, model FROM threads WHERE id = ${threadId} AND ${isNotBeingDeletedOf(sql, "threads")}`;
  return row ?? null;
});
