import type { Settings } from "@outlore/contracts";
import { Effect } from "effect";
import { Commands, changed } from "../command/index.ts";
import { readSettings, type SettingWriter, writeSettings } from "../core/index.ts";
import { applyGlobalBudget } from "./budgetChanges.ts";

/** Saves settings from the current row as the named writer, then applies any change to the global budget. */
export const saveSettings = Effect.fnUntraced(function* (writer: SettingWriter, next: (saved: Settings) => Settings) {
  const commands = yield* Commands;
  const settings = yield* commands.run(
    Effect.gen(function* () {
      return changed(yield* writeSettings(writer, next(yield* readSettings)));
    }),
  );
  yield* commands.run(applyGlobalBudget());
  return settings;
});
