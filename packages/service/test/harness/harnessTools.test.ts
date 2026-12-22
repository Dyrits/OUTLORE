import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { vi } from "vitest";
import { HarnessTools, liveHarnessToolsLayer } from "../../src/index.ts";
import { callTool, listToolNames } from "../fixtures/mcp.ts";
import { call, settle, startMission, temporary } from "../fixtures/service.ts";
import { idleWith, withHarnesses } from "../fixtures/standIns.ts";

describe("serving a thread's tools", () => {
  it.live("lists the thread tools without Claude Code's permission prompt tool", () => {
    const { layer } = withHarnesses();
    return Effect.gen(function* () {
      const codex = yield* startMission({ harness: "codex", text: "Hello" });
      const claude = yield* startMission({ harness: "claude", text: "Hello" });
      yield* settle(codex.missionId, idleWith(1));
      const codexTools = yield* listToolNames(codex.threadId);
      const claudeTools = yield* listToolNames(claude.threadId);
      expect(codexTools).not.toContain("answer_prompt");
      expect(codexTools).toContain("request_approval");
      expect(claudeTools).toContain("answer_prompt");
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses Claude Code's permission prompt tool to a harness that does not use it", () => {
    const { layer } = withHarnesses();
    return Effect.gen(function* () {
      const codex = yield* startMission({ harness: "codex", text: "Hello" });
      yield* settle(codex.missionId, idleWith(1));
      const answered = yield* callTool(codex.threadId, "answer_prompt", {
        input: { command: "echo dummy" },
        tool_name: "Bash",
      });
      expect(answered.result.isError).toBe(true);
      expect(answered.result.content[0]?.text).toBe("This tool is not available to this thread.");
    }).pipe(Effect.provide(layer));
  });
});

describe("installing and updating harnesses", () => {
  it.live("updates Vibe without starting its interactive interface", () => {
    const calls: Array<unknown> = [];
    return Effect.gen(function* () {
      const tools = yield* HarnessTools;
      yield* tools.update("vibe");
      expect(calls).toEqual([["uv", ["tool", "upgrade", "mistral-vibe"], {}, 300000]]);
    }).pipe(
      Effect.provide(
        liveHarnessToolsLayer(
          {
            antigravity: "antigravity",
            claude: "claude",
            cline: "cline",
            codex: "codex",
            copilot: "copilot",
            cursor: "cursor",
            devin: "devin",
            hermes: "hermes",
            muse: "muse",
            opencode: "opencode",
            pi: "pi",
            vibe: "vibe-acp",
          },
          (...args) => {
            calls.push(args);
            return Effect.succeed({ code: 0, output: "", stdout: "" });
          },
        ),
      ),
    );
  });

  it.live("refuses Update on a harness that has no update command of its own", () => {
    const calls: Array<unknown> = [];
    return Effect.gen(function* () {
      const tools = yield* HarnessTools;
      // Muse's and Pi's CLIs have none: nothing runs, and the owner reads how their releases arrive instead.
      const failure = yield* tools.update("muse").pipe(Effect.flip);
      expect(failure.message).toContain("Muse has no update command");
      expect(failure.message).toContain("Refresh");
      const pi = yield* tools.update("pi").pipe(Effect.flip);
      expect(pi.message).toContain("Pi has no update command");
      expect(calls).toEqual([]);
    }).pipe(
      Effect.provide(
        liveHarnessToolsLayer(
          {
            antigravity: "antigravity",
            claude: "claude",
            cline: "cline",
            codex: "codex",
            copilot: "copilot",
            cursor: "cursor",
            devin: "devin",
            hermes: "hermes",
            muse: "muse",
            opencode: "opencode",
            pi: "pi",
            vibe: "vibe-acp",
          },
          (...args) => {
            calls.push(args);
            return Effect.succeed({ code: 0, output: "", stdout: "" });
          },
        ),
      ),
    );
  });

  it.live("offers an update only to a harness with a newer version, and updates it", () => {
    const { layer, updates } = withHarnesses();
    updates.available.codex = "0.167.0";
    return Effect.gen(function* () {
      const before = yield* call({ _tag: "ListHarnesses" });
      expect(before.harnesses.map((harness) => harness.update)).toEqual([
        null,
        "0.167.0",
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
      const after = yield* call({ _tag: "UpdateHarness", harness: "codex" });
      expect(updates.updated).toEqual(["codex"]);
      expect(after.harnesses.map((harness) => harness.update)).toEqual([
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
    }).pipe(Effect.provide(layer));
  });

  it.live("installs a missing harness and returns its refreshed status", () => {
    const { layer, missing } = withHarnesses();
    missing.add("codex");
    return Effect.gen(function* () {
      const before = yield* call({ _tag: "ListHarnesses" });
      expect(before.harnesses[1]?.problem).toBe("Not installed");
      const result = yield* call({ _tag: "InstallHarness", harness: "codex" });
      expect(missing.has("codex")).toBe(false);
      expect(result.harnesses[1]).toMatchObject({ problem: null, version: "fake" });
    }).pipe(Effect.provide(layer));
  });

  it.live("refuses installation over a working harness", () => {
    const { layer } = withHarnesses();
    return Effect.gen(function* () {
      const result = yield* call({ _tag: "InstallHarness", harness: "codex" }).pipe(Effect.flip);
      expect(result.message).toContain("already installed");
    }).pipe(Effect.provide(layer));
  });
});

describe("signing in to a harness", () => {
  it.live("runs a sign-in without a terminal to its end, and opens an inline terminal for an interactive one", () => {
    const { layer } = withHarnesses();
    return Effect.gen(function* () {
      const claude = yield* call({ _tag: "SignInAccount", accountId: null, harness: "claude" });
      expect(claude._tag).toBe("Finished");
      if (claude._tag === "Finished") {
        expect(claude.harnesses.harnesses.map((harness) => harness.name)).toEqual([
          "claude",
          "codex",
          "opencode",
          "vibe",
          "hermes",
          "muse",
          "pi",
          "cursor",
          "copilot",
          "cline",
          "devin",
          "antigravity",
        ]);
      }
      expect(yield* call({ _tag: "SignInAccount", accountId: null, harness: "opencode" })).toEqual({
        _tag: "Terminal",
        terminal: { terminalId: "sign-in:opencode:own", title: "OpenCode sign-in" },
      });
    }).pipe(Effect.provide(layer));
  });

  it.live("waits for the harness's own sign-in in the account's folder, with no window", () => {
    const folder = temporary("outlore-sign-in-test-");
    const log = join(folder, "log");
    const command = join(folder, "claude");
    writeFileSync(
      command,
      `#!/bin/sh\necho "$CLAUDE_CONFIG_DIR $*" > ${JSON.stringify(log)}\nif [ -f ${JSON.stringify(join(folder, "fail"))} ]; then echo one; echo two; echo 'no way'; exit 1; fi\necho 'Login successful'\n`,
    );
    chmodSync(command, 0o755);
    return Effect.gen(function* () {
      const tools = yield* HarnessTools;
      expect(yield* tools.openSignIn("claude", "/accounts/second")).toEqual({ _tag: "Finished" });
      expect(readFileSync(log, "utf8").trim()).toBe("/accounts/second auth login");
      writeFileSync(join(folder, "fail"), "");
      const failure = yield* tools.openSignIn("claude", null).pipe(Effect.flip);
      expect(failure.message).toBe("Claude Code did not sign in. one two no way");
    }).pipe(
      Effect.provide(
        liveHarnessToolsLayer({
          antigravity: "antigravity",
          claude: command,
          cline: "cline",
          codex: "codex",
          copilot: "copilot",
          cursor: "cursor",
          devin: "devin",
          hermes: "hermes",
          muse: "muse",
          opencode: "opencode",
          pi: "pi",
          vibe: "vibe-acp",
        }),
      ),
    );
  });

  it.live("offers Gemini's ACP sign-in for the inline terminal while Devin still needs its own surface", () => {
    return Effect.gen(function* () {
      const tools = yield* HarnessTools;
      const failure = yield* tools.openSignIn("devin", null).pipe(Effect.flip);
      expect(failure.message).toContain("Devin has no sign-in command of its own");
      expect(failure.message).toContain("press Refresh");
      const folder = temporary("outlore-gemini-sign-in-");
      const path = `${folder}:${process.env.PATH}`;
      vi.stubEnv("PATH", path);
      vi.stubEnv("GEMINI_HOME", join(folder, "Gemini's state"));
      try {
        const home = `${folder}/Gemini'\\''s state`;
        const expected = `'antigravity' acp '--gemini-dir=${home}' --app-data-dir=antigravity-acp --login`;
        expect(yield* tools.openSignIn("antigravity", null)).toEqual({
          _tag: "Terminal",
          command: expected,
          env: {
            AGY_CLI_DISABLE_AUTO_UPDATE: "true",
            GEMINI_HOME: join(folder, "Gemini's state"),
            PATH: path,
          },
          label: "Gemini (Antigravity)",
        });
      } finally {
        vi.unstubAllEnvs();
      }
    }).pipe(
      Effect.provide(
        liveHarnessToolsLayer({
          antigravity: "antigravity",
          claude: "claude",
          cline: "cline",
          codex: "codex",
          copilot: "copilot",
          cursor: "cursor",
          devin: "devin",
          hermes: "hermes",
          muse: "muse",
          opencode: "opencode",
          pi: "pi",
          vibe: "vibe-acp",
        }),
      ),
    );
  });
});

/** An `opencode` whose `models` answer is the content of a file, one line logged for each time it runs. */
const listingOpenCode = () => {
  const directory = realpathSync(temporary("outlore-listing-"));
  const models = join(directory, "models");
  const runs = join(directory, "runs");
  const command = join(directory, "opencode");
  writeFileSync(
    command,
    `#!/bin/sh\nif [ "$1" = models ]; then echo run >> ${JSON.stringify(runs)}; answer=$(cat ${JSON.stringify(models)}); sleep 0.2; printf '%s\\n' "$answer"; exit 0; fi\nexit 1\n`,
  );
  chmodSync(command, 0o755);
  return {
    layer: liveHarnessToolsLayer(
      {
        antigravity: "antigravity",
        claude: "claude",
        cline: "cline",
        codex: "codex",
        copilot: "copilot",
        cursor: "cursor",
        devin: "devin",
        hermes: "hermes",
        muse: "muse",
        opencode: command,
        pi: "pi",
        vibe: "vibe-acp",
      },
      () => Effect.succeed({ code: 0, output: "", stdout: "" }),
    ),
    offer: (...ids: ReadonlyArray<string>) => writeFileSync(models, ids.map((id) => `${id}\n`).join("")),
    runs: () => (existsSync(runs) ? readFileSync(runs, "utf8").trim().split("\n").length : 0),
  };
};

const listed = Effect.gen(function* () {
  const tools = yield* HarnessTools;
  return (yield* tools.listModels("opencode", null)).map((option) => option.id);
});

// The read behind an answer ends on its own; the test clock does not move while it does.
const readEnds = Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 800)));

describe("keeping a harness's model list", () => {
  it.effect("answers an expired list at once and reads it again behind the ask", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/a", "provider/b");
    return Effect.gen(function* () {
      expect(yield* listed).toEqual(["provider/a", "provider/b"]);
      openCode.offer("provider/a", "provider/b", "provider/c");
      yield* TestClock.adjust("11 minutes");
      expect(yield* listed).toEqual(["provider/a", "provider/b"]);
      yield* readEnds;
      expect(yield* listed).toEqual(["provider/a", "provider/b", "provider/c"]);
      expect(openCode.runs()).toBe(2);
    }).pipe(Effect.provide(openCode.layer));
  });

  it.effect("starts the tool once for asks that arrive while it is being read", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/a", "provider/b");
    return Effect.gen(function* () {
      const both = yield* Effect.all([listed, listed], { concurrency: "unbounded" });
      expect(both).toEqual([
        ["provider/a", "provider/b"],
        ["provider/a", "provider/b"],
      ]);
      expect(openCode.runs()).toBe(1);
    }).pipe(Effect.provide(openCode.layer));
  });

  it.effect("drops a kept list when the read behind it finds no model, so the next ask reads again", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/a", "provider/b");
    return Effect.gen(function* () {
      yield* listed;
      openCode.offer();
      yield* TestClock.adjust("11 minutes");
      expect(yield* listed).toEqual(["provider/a", "provider/b"]);
      yield* readEnds;
      expect(yield* listed).toEqual([]);
      expect(openCode.runs()).toBe(3);
    }).pipe(Effect.provide(openCode.layer));
  });

  it.effect("keeps a list of one model, which is not the default alone", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/only");
    return Effect.gen(function* () {
      expect(yield* listed).toEqual(["provider/only"]);
      expect(yield* listed).toEqual(["provider/only"]);
      expect(openCode.runs()).toBe(1);
    }).pipe(Effect.provide(openCode.layer));
  });

  it.effect("does not let a read begun before an update answer, or be kept, after it", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/a", "provider/b");
    return Effect.gen(function* () {
      const tools = yield* HarnessTools;
      const early = yield* Effect.forkChild(listed);
      yield* Effect.promise(async () => {
        while (openCode.runs() === 0) await new Promise((resolve) => setTimeout(resolve, 10));
      });
      openCode.offer("provider/a", "provider/c");
      yield* tools.update("opencode");
      expect(yield* listed).toEqual(["provider/a", "provider/c"]);
      expect(yield* Fiber.join(early)).toEqual(["provider/a", "provider/b"]);
      expect(yield* listed).toEqual(["provider/a", "provider/c"]);
      expect(openCode.runs()).toBe(2);
    }).pipe(Effect.provide(openCode.layer));
  });

  it.effect("forgets a harness's list when the harness is updated", () => {
    const openCode = listingOpenCode();
    openCode.offer("provider/a", "provider/b");
    return Effect.gen(function* () {
      yield* listed;
      openCode.offer("provider/a", "provider/c");
      const tools = yield* HarnessTools;
      yield* tools.update("opencode");
      expect(yield* listed).toEqual(["provider/a", "provider/c"]);
    }).pipe(Effect.provide(openCode.layer));
  });
});
