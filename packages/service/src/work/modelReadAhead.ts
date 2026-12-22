import { Effect, Layer } from "effect";
import { readModelsAhead } from "./accounts.ts";

/** Reads the model lists once when the service starts, so the first screen that asks does not wait for them. */
export const modelReadAheadLayer = Layer.effectDiscard(Effect.forkScoped(Effect.orDie(readModelsAhead)));
