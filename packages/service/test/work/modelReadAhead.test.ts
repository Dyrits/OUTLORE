import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import type { HarnessName } from "@outlore/contracts";
import { Effect, Layer, Redacted } from "effect";
import { harnessNames } from "../../src/harness/index.ts";
import {
  fakeHarnessLayer,
  fakeHarnessToolsLayer,
  HarnessTools,
  liveHarnessToolsLayer,
  serviceLayer,
} from "../../src/index.ts";
import { call, temporary } from "../fixtures/service.ts";
import { fakeCustody } from "../fixtures/vault.ts";

/** The fake tools, recording every model list they are asked for as `harness:account folder`. */
const recording = (asked: Array<string>, missing: ReadonlyArray<HarnessName>, signedOut: ReadonlyArray<string>) =>
  Layer.effect(
    HarnessTools,
    Effect.gen(function* () {
      const fake = yield* HarnessTools;
      return HarnessTools.of({
        ...fake,
        listModels: (harness, configDirectory) =>
          Effect.sync(() => asked.push(`${harness}:${configDirectory ?? ""}`)).pipe(
            Effect.andThen(fake.listModels(harness, configDirectory)),
          ),
        readSignIn: (harness, configDirectory) =>
          signedOut.includes(configDirectory ?? "")
            ? Effect.succeed({ detail: null, signIn: "SignedOut" })
            : fake.readSignIn(harness, configDirectory),
      });
    }),
  ).pipe(Layer.provide(fakeHarnessToolsLayer([], undefined, new Set(missing))));

const started = (directory: string, harnessTools: Layer.Layer<HarnessTools>, custody = fakeCustody()) =>
  serviceLayer({
    accountsRoot: join(directory, "accounts"),
    filename: join(directory, "store.sqlite"),
    harness: fakeHarnessLayer("10 millis"),
    harnessTools,
    homeFolder: directory,
    keyCustodies: [custody],
    scratchRoot: join(directory, "missions"),
  });

const settled = (asked: ReadonlyArray<string>, count: number) =>
  Effect.gen(function* () {
    for (let attempt = 0; attempt < 100 && asked.length < count; attempt++) yield* Effect.sleep("20 millis");
    yield* Effect.sleep("100 millis");
    return asked.toSorted();
  });

describe("reading the model lists when the service starts", () => {
  it.live("reads each installed harness's list once, before any screen asks", () => {
    const asked: Array<string> = [];
    const installed = harnessNames.filter((harness) => harness !== "codex");
    return Effect.gen(function* () {
      expect(yield* settled(asked, installed.length)).toEqual(installed.map((harness) => `${harness}:`).toSorted());
    }).pipe(Effect.provide(started(temporary("outlore-read-ahead-"), recording(asked, ["codex"], []))));
  });

  it.live("reads the owner's added accounts too, except a signed-out one and a key account", () => {
    const directory = temporary("outlore-read-ahead-");
    const custody = fakeCustody();
    const folderOf = (id: string) => join(directory, "accounts", id);
    const asked: Array<string> = [];
    const signedOut: Array<string> = [];
    return Effect.gen(function* () {
      const ids = yield* Effect.gen(function* () {
        yield* call({ _tag: "AddAccount", harness: "claude", label: "Work" });
        yield* call({ _tag: "AddAccount", harness: "claude", label: "Away" });
        const all = yield* call({ _tag: "AddKeyAccount", key: Redacted.make("dummy"), label: "Key", provider: "zai" });
        const accounts = all.harnesses.find((harness) => harness.name === "claude")?.accounts ?? [];
        const idOf = (label: string) => accounts.find((account) => account.label === label)?.id ?? "";
        return { away: idOf("Away"), key: idOf("Key"), work: idOf("Work") };
      }).pipe(Effect.provide(started(directory, recording([], [], []), custody)));
      expect(Object.values(ids)).not.toContain("");
      signedOut.push(folderOf(ids.away));
      yield* settled(asked, harnessNames.length + 1).pipe(
        Effect.provide(started(directory, recording(asked, [], signedOut), custody)),
      );
      expect(asked).toContain(`claude:${folderOf(ids.work)}`);
      expect(asked).not.toContain(`claude:${folderOf(ids.away)}`);
      expect(asked).not.toContain(`claude:${folderOf(ids.key)}`);
    });
  });

  it.live("leaves the first screen nothing to run for a list: the tool was run once, at the start", () => {
    const directory = temporary("outlore-read-ahead-");
    const runs = join(directory, "runs");
    const command = join(directory, "opencode");
    writeFileSync(
      command,
      `#!/bin/sh\nif [ "$1" = --version ]; then echo 1.0.0; exit 0; fi\nif [ "$1" = models ]; then echo run >> ${JSON.stringify(runs)}; printf 'provider/a\\nprovider/b\\n'; exit 0; fi\nexit 1\n`,
    );
    chmodSync(command, 0o755);
    const none = join(directory, "none");
    const tools = liveHarnessToolsLayer({
      antigravity: none,
      claude: none,
      cline: none,
      codex: none,
      copilot: none,
      cursor: none,
      devin: none,
      hermes: none,
      muse: none,
      opencode: command,
      pi: none,
      vibe: none,
    });
    const count = () => (existsSync(runs) ? readFileSync(runs, "utf8").trim().split("\n").length : 0);
    return Effect.gen(function* () {
      for (let attempt = 0; attempt < 200 && count() === 0; attempt++) yield* Effect.sleep("20 millis");
      expect(count()).toBe(1);
      const listed = yield* call({ _tag: "ListHarnesses" });
      const openCode = listed.harnesses.find((harness) => harness.name === "opencode");
      expect(openCode?.models.map((model) => model.id)).toEqual(["provider/a", "provider/b"]);
      expect(count()).toBe(1);
    }).pipe(Effect.provide(started(directory, tools)));
  });
});
