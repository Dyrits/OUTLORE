import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { type HarnessName, harnessLabels, harnessNames } from "@outlore/contracts";
import { Effect, Layer } from "effect";
import { asksFirstVaultDenialOf, Harness, type HarnessAdapter } from "../../src/core/index.ts";
import { fakeHarnessLayer } from "../../src/harness/index.ts";
import { harnessLabelOf, Vault, vaultLayer } from "../../src/vault/index.ts";
import { temporary } from "../fixtures/service.ts";
import { fakeCustody } from "../fixtures/vault.ts";

describe("the Vault's harness probes and labels", () => {
  it("names every registered harness by its label from contracts", () => {
    for (const name of harnessNames) expect(harnessLabelOf(name)).toBe(harnessLabels[name]);
    expect(harnessLabelOf("unknown-harness")).toBe("unknown-harness");
    // Inherited Object prototype keys are never mistaken for harness names.
    expect(harnessLabelOf("toString")).toBe("toString");
  });

  it.live("probes every registered harness, so no sandboxed harness can be omitted", () => {
    const probed: Array<HarnessName> = [];
    const recordingHarness = Layer.effect(
      Harness,
      Effect.map(
        Harness,
        (base): HarnessAdapter => ({
          ...base,
          readVaultDenial: (harness) =>
            Effect.sync(() => {
              probed.push(harness);
              return harness === "cursor"
                ? { harness, reason: "Cursor sandbox was not verified.", status: "Unverified" }
                : asksFirstVaultDenialOf(harness);
            }),
        }),
      ),
    ).pipe(Layer.provide(fakeHarnessLayer("10 millis")));

    const folder = join(temporary("outlore-vault-probe-"), "vault");
    const layer = vaultLayer(folder, [fakeCustody("keyFile")]).pipe(Layer.provide(recordingHarness));

    return Effect.gen(function* () {
      const vault = yield* Vault;
      const protection = yield* vault.protection;
      expect([...probed].toSorted()).toEqual([...harnessNames].toSorted());
      expect(protection.isAllowed).toBe(false);
      expect(protection.reason).toBe("Not protected from Cursor: Cursor sandbox was not verified.");
    }).pipe(Effect.provide(layer));
  });
});
