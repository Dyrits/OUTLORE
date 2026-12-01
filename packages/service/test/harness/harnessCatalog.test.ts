import {
  harnessLabels as contractHarnessLabels,
  harnessNames as contractHarnessNames,
  type HarnessName,
  harnessDescriptors,
  type ImageInputSupport,
  type ModelChoice,
} from "@outlore/contracts";
import { Effect, Record } from "effect";
import { describe, expect, it } from "vitest";
import type { Containment } from "../../src/core/index.ts";
import {
  approvalInstructionsOf,
  commandEnvVarOf,
  defaultCommandOf,
  harnesses,
  harnessFacts,
  harnessLabels,
  harnessNames,
  makeHarnessRouter,
} from "../../src/harness/index.ts";
import { contextLimitLineOf } from "../../src/work/contextWarning.ts";

describe("deriving service harness tables from one definition", () => {
  it("re-exports harnessLabels and harnessNames directly from contracts", () => {
    expect(harnessLabels).toBe(contractHarnessLabels);
    expect(harnessNames).toBe(contractHarnessNames);
  });

  it("keeps harnessFacts and harnesses aligned with every harness in contracts", () => {
    const expectedNames = [...harnessNames].toSorted();
    expect(Object.keys(harnessFacts).toSorted()).toEqual(expectedNames);
    expect(Object.keys(harnesses).toSorted()).toEqual(expectedNames);
    for (const name of harnessNames) {
      const descriptor = harnessDescriptors[name];
      expect(harnessFacts[name].label).toBe(descriptor.label);
      expect(harnessFacts[name].company).toBe(descriptor.company);
      expect(harnesses[name].label).toBe(descriptor.label);
      expect(harnesses[name].company).toBe(descriptor.company);
      expect(harnessFacts[name].defaultExecutable.trim().length).toBeGreaterThan(0);
    }
  });

  it("derives command environment variables and default executables from harnessFacts", () => {
    for (const name of harnessNames) {
      expect(commandEnvVarOf(name)).toBe(`OUTLORE_${name.toUpperCase()}_PATH`);
      expect(defaultCommandOf(name, () => false)).toBe(harnessFacts[name].defaultExecutable);
    }
    expect(defaultCommandOf("antigravity", (executable) => executable === "antigravity")).toBe("antigravity");
    expect(defaultCommandOf("antigravity", () => false)).toBe("agy");
    expect(defaultCommandOf("cursor", () => false)).toBe("cursor-agent");
    expect(defaultCommandOf("vibe", () => false)).toBe("vibe-acp");
  });

  it("reads sandbox advice for approval instructions from harnessFacts", () => {
    const sandboxedFull = {
      approvalLevel: "RiskyOnly" as const,
      areEditsUnasked: true,
      canWorkOutsideSandbox: true,
      containment: "Sandboxed" as const,
      isEverythingUnasked: true,
      permissionKinds: [],
    };
    const sandboxedAsking = {
      ...sandboxedFull,
      canWorkOutsideSandbox: false,
      isEverythingUnasked: false,
    };
    for (const name of harnessNames) {
      const advice = harnessFacts[name].sandboxAdvice;
      const fullText = approvalInstructionsOf(sandboxedFull, name);
      const askingText = approvalInstructionsOf(sandboxedAsking, name);
      if (advice !== null) {
        expect(fullText).toContain(advice.allowed);
        if (advice.asking !== null) expect(askingText).toContain(advice.asking);
      } else {
        expect(fullText).not.toContain("dangerouslyDisableSandbox");
        expect(fullText).not.toContain("per-command escalation");
      }
    }
  });

  it("builds a router covering every registered harness with a containment answer and Vault denial report", () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const commands = Record.map(harnessFacts, (facts) => facts.defaultExecutable);
          const router = yield* makeHarnessRouter(commands, {
            idleTimeout: "1 minute",
            sandboxProblem: "disabled in unit test",
          });
          for (const name of harnessNames) {
            const containment = router.containmentOf(name, "RiskyOnly");
            expect(["Sandboxed", "Unprotected"]).toContain(containment);
            if (harnessFacts[name].containment === "Unprotected") {
              expect(containment).toBe("Unprotected");
              expect(yield* router.readVaultDenial(name, "/tmp/unused-vault")).toMatchObject({
                harness: name,
                status: "AsksFirst",
              });
            }
          }
          expect(router.containmentOf("codex", "RiskyOnly")).toBe("Sandboxed");
          expect(router.containmentOf("claude", "RiskyOnly")).toBe("Unprotected");
        }),
      ),
    ));

  it("declares containment, sandbox escalation, image support, compaction, resume, cheapest model, and plan-limit matching for every registered harness", () => {
    const expected = {
      antigravity: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: true,
        imageInput: "Supported",
      },
      claude: {
        canCompactItself: true,
        canResumeInterruptedInput: true,
        cheapestModel: "claude-haiku-5-5",
        containment: "Sandboxed",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      cline: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      codex: {
        canCompactItself: false,
        canResumeInterruptedInput: false,
        cheapestModel: "default",
        containment: "Sandboxed",
        hasAutomaticEscalation: true,
        hasGroupedPlanLimits: false,
        imageInput: "PerModel",
      },
      copilot: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      cursor: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      devin: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      hermes: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      muse: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      opencode: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Sandboxed",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
      pi: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Unsupported",
      },
      vibe: {
        canCompactItself: false,
        canResumeInterruptedInput: true,
        cheapestModel: "default",
        containment: "Unprotected",
        hasAutomaticEscalation: false,
        hasGroupedPlanLimits: false,
        imageInput: "Supported",
      },
    } satisfies Record<
      HarnessName,
      {
        readonly canCompactItself: boolean;
        readonly canResumeInterruptedInput: boolean;
        readonly cheapestModel: ModelChoice;
        readonly containment: Containment;
        readonly hasAutomaticEscalation: boolean;
        readonly hasGroupedPlanLimits: boolean;
        readonly imageInput: ImageInputSupport;
      }
    >;

    for (const name of harnessNames) {
      const facts = harnessFacts[name];
      const row = expected[name];
      expect(facts.containment, name).toBe(row.containment);
      expect(facts.canCompactItself, name).toBe(row.canCompactItself);
      expect(facts.canResumeInterruptedInput, name).toBe(row.canResumeInterruptedInput);
      expect(facts.cheapestModel, name).toBe(row.cheapestModel);
      expect(facts.imageInput, name).toBe(row.imageInput);
      expect(facts.imageInput, name).toBe(harnessDescriptors[name].imageInput);
      expect(facts.sandboxAdvice?.hasAutomaticEscalation ?? false, name).toBe(row.hasAutomaticEscalation);
      if (facts.containment === "Unprotected") expect(facts.sandboxAdvice, name).toBeNull();
      expect(facts.isPlanLimitFor("Others · Weekly", "gemini-4-neon-medium"), name).toBe(!row.hasGroupedPlanLimits);
      const line = contextLimitLineOf({ isSoftLimit: true, tokens: 100_000 }, name);
      if (row.canCompactItself) expect(line, name).toContain(`${facts.label} also compacts on its own`);
      else expect(line, name).not.toContain("also compacts on its own");
    }
  });
});
