import type { ModelOption } from "@outlore/contracts";
import { textFieldOf } from "../core/index.ts";

// How Pi's models are named for each provider it fronts: a leaf the Pi harness and its RPC framing both read.

/** A provider backed by the Pi CLI. */
export type PiProvider = "pi" | "inception" | "deepseek" | "openrouter";

/**
 * Splits a qualified Pi picker id back into the upstream provider and the model id; null when the id is not qualified.
 * The provider part is URI-encoded, so the first slash is always the separator, whatever slashes the model id holds.
 */
export const piModelPartsOf = (id: string): { readonly model: string; readonly provider: string } | null => {
  const separator = id.indexOf("/");
  if (separator < 1) return null;
  try {
    return { model: id.slice(separator + 1), provider: decodeURIComponent(id.slice(0, separator)) };
  } catch {
    return null;
  }
};

/** Selects the models advertised by Pi for one provider without changing their identifiers. */
export const piModelsOf = (models: ReadonlyArray<unknown>, provider: PiProvider): Array<ModelOption> =>
  models.flatMap((model): Array<ModelOption> => {
    const id = textFieldOf(model, "id");
    const modelProvider = textFieldOf(model, "provider");
    if (id === null || modelProvider === null || (provider !== "pi" && modelProvider !== provider)) return [];
    return [
      {
        efforts: [],
        id: provider === "pi" ? `${encodeURIComponent(modelProvider)}/${id}` : id,
        label: textFieldOf(model, "name") ?? id,
      },
    ];
  });
