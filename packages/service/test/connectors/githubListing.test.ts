import { createServer, type IncomingMessage } from "node:http";
import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { connectorBackendsLayer } from "../../src/connectors/backends/defaultBackends.ts";
import { httpMcpBackend } from "../../src/connectors/backends/httpMcp.ts";
import { hasBearerChallenge } from "../../src/connectors/backends/httpMcpTransport.ts";
import type { CatalogBackend, CatalogEntry } from "../../src/connectors/catalog.ts";
import { githubEntry } from "../../src/connectors/entries/github.ts";
import { fieldOf, textFieldOf } from "../../src/core/index.ts";
import { install, inWorld, untilIdle } from "../fixtures/connectorWorld.ts";
import { listTools } from "../fixtures/mcp.ts";
import { call, startMission } from "../fixtures/service.ts";

// A stand-in for GitHub's remote MCP server, answering the way its source and a live probe (2026-12-01) show it does:
// stateless (a `tools/list` with no session is served), a missing Authorization header is 401 `invalid_request`, a
// well-formed but unknown token is 401 `invalid_token`, and a header whose token is not in one of GitHub's formats is
// 400 `invalid_token` with the body "Authorization header is badly formatted" (`pkg/utils/token.go` of
// github/github-mcp-server: the scheme `Bearer ` is stripped once, the rest must start with `ghp_`, `github_pat_`,
// `gho_`, `ghu_` or `ghs_`, or be 40 lowercase hex characters).

const goodToken = "ghp_0123456789abcdefghijklmnopqrstuvwxyz01";
const challenge = (error: string, description: string) =>
  `Bearer error="${error}", error_description="${description}", resource_metadata="https://example.test/.well-known/oauth-protected-resource/mcp/"`;

const isGithubToken = (token: string) =>
  /^(ghp_|github_pat_|gho_|ghu_|ghs_)/.test(token) || /^[a-f0-9]{40}$/.test(token);

/** What the stand-in answers a request with, from its Authorization header alone, as GitHub does. */
const authAnswerOf = (request: IncomingMessage) => {
  const header = request.headers.authorization ?? "";
  if (header === "")
    return { status: 401, www: challenge("invalid_request", "No access token was provided in this request") };
  const token = header.length > 7 && header.slice(0, 7).toLowerCase() === "bearer " ? header.slice(7) : header;
  if (!isGithubToken(token)) return { status: 400, www: challenge("invalid_token", "Invalid token") };
  return token === goodToken ? null : { status: 401, www: challenge("invalid_token", "Token is not authorized") };
};

type Stand = { readonly sessionHeaders: Array<string | undefined>; readonly url: string };

const githubStandIn = (options: { readonly garbage?: boolean; readonly wwwAuthenticate?: string } = {}) =>
  Effect.acquireRelease(
    Effect.callback<Stand & { readonly close: () => void }, Error>((resume) => {
      const sessionHeaders: Array<string | undefined> = [];
      const server = createServer((request, response) => {
        const chunks: Buffer[] = [];
        request.on("data", (chunk: Buffer) => chunks.push(chunk));
        request.on("end", () => {
          sessionHeaders.push(request.headers["mcp-session-id"] as string | undefined);
          const refusal = authAnswerOf(request);
          if (refusal !== null) {
            response
              .writeHead(refusal.status, {
                "content-type": "text/plain; charset=utf-8",
                "www-authenticate": options.wwwAuthenticate ?? refusal.www,
              })
              .end(
                refusal.status === 400 ? "bad request: Authorization header is badly formatted\n" : "unauthorized\n",
              );
            return;
          }
          const message: unknown = JSON.parse(Buffer.concat(chunks).toString());
          const id = fieldOf(message, "id");
          const method = textFieldOf(message, "method");
          if (typeof id !== "number") {
            response.writeHead(202).end();
            return;
          }
          const result =
            method === "initialize"
              ? {
                  capabilities: { tools: {} },
                  protocolVersion: "2025-06-18",
                  serverInfo: { name: "github", version: "1" },
                }
              : { tools: [{ description: "Reads a repository", inputSchema: { type: "object" }, name: "get_me" }] };
          response
            .writeHead(200, { "content-type": "application/json" })
            .end(options.garbage === true ? "{}" : JSON.stringify({ id, jsonrpc: "2.0", result }));
        });
      });
      server.once("error", (error) => resume(Effect.fail(error)));
      server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        if (address === null || typeof address === "string") {
          resume(Effect.fail(new Error("the stand-in has no address")));
          return;
        }
        resume(
          Effect.succeed({
            close: () => server.close(),
            sessionHeaders,
            url: `http://127.0.0.1:${address.port}/mcp/`,
          }),
        );
      });
    }),
    (stand) => Effect.sync(stand.close),
  );

/** GitHub's own catalog entry, with the stand-in's address in place of `api.githubcopilot.com`. */
const entryAt = (url: string): CatalogEntry => ({
  ...githubEntry,
  backend: { ...githubEntry.backend, url } as CatalogBackend,
});

const httpOf = (url: string) => entryAt(url).backend as Extract<CatalogBackend, { _tag: "Http" }>;

describe("the GitHub connector's tool listing", () => {
  it.live(
    "lists the tools of a well-formed token against GitHub's stateless server (which returns no session id)",
    () =>
      githubStandIn().pipe(
        Effect.flatMap((stand) =>
          Effect.gen(function* () {
            const tools = yield* httpMcpBackend(httpOf(stand.url)).listTools(goodToken);
            expect(tools.map((tool) => tool.name)).toEqual(["get_me"]);
            expect(stand.sessionHeaders).toEqual([undefined, undefined, undefined]);
          }),
        ),
      ),
  );

  it.live(
    "classes GitHub's 400 for a badly formed Authorization header as a refused sign-in, not a silent failure",
    () =>
      githubStandIn().pipe(
        Effect.flatMap((stand) =>
          Effect.gen(function* () {
            // A token pasted with its scheme, so the header reads `Bearer Bearer ghp_...`.
            const failure = yield* Effect.flip(httpMcpBackend(httpOf(stand.url)).listTools(`Bearer ${goodToken}`));
            expect(failure.httpStatus).toBe(400);
            expect(failure.class).toBe("Disconnected");
          }),
        ),
      ),
  );

  it.live(
    "marks the connector Needs connecting, with its reason on the card, when GitHub refuses the token's format",
    () =>
      githubStandIn().pipe(
        Effect.flatMap((stand) =>
          inWorld({ backends: connectorBackendsLayer, entries: [entryAt(stand.url)], hasKey: false }, (world) =>
            Effect.gen(function* () {
              world.vault.put("github", "Personal access token", `Bearer ${goodToken}`);
              yield* install("github");
              // Before the fix the install's own listing failed silently, and the card read Ready with no tools.
              const [card] = yield* call({ _tag: "ListConnectors" });
              expect(card).toMatchObject({
                needs: "GitHub refused its sign-in or permission. Connect it again.",
                state: "NeedsConnecting",
              });
              const quest = yield* startMission({ harness: "claude", text: "Hello" });
              yield* untilIdle(quest.missionId);
              expect(JSON.stringify(yield* listTools(quest.threadId))).not.toContain("github__");
            }),
          ),
        ),
      ),
  );

  it.live("tells the thread when a listing fails in a way that is not a refusal, instead of staying silent", () =>
    githubStandIn({ garbage: true }).pipe(
      Effect.flatMap((stand) =>
        inWorld({ backends: connectorBackendsLayer, entries: [entryAt(stand.url)], hasKey: false }, (world) =>
          Effect.gen(function* () {
            world.vault.put("github", "Personal access token", goodToken);
            yield* install("github");
            const quest = yield* startMission({ harness: "claude", text: "Hello" });
            const done = yield* untilIdle(quest.missionId);
            expect(done.handovers.map((line) => line.text)).toEqual([
              "GitHub could not list its tools, so this turn goes on without it.",
            ]);
            expect(JSON.stringify(yield* listTools(quest.threadId))).not.toContain("github__");
          }),
        ),
      ),
    ),
  );

  it.live("matches a Bearer challenge in any position on HTTP 400 and ignores look-alike schemes", () =>
    Effect.gen(function* () {
      const multi = yield* githubStandIn({
        wwwAuthenticate: `Basic realm="mcp", ${challenge("invalid_token", "Invalid token")}`,
      }).pipe(
        Effect.flatMap((stand) => Effect.flip(httpMcpBackend(httpOf(stand.url)).listTools(`Bearer ${goodToken}`))),
      );
      expect(multi.httpStatus).toBe(400);
      expect(multi.class).toBe("Disconnected");

      const lookAlike = yield* githubStandIn({ wwwAuthenticate: 'Bearer-Other realm="mcp"' }).pipe(
        Effect.flatMap((stand) => Effect.flip(httpMcpBackend(httpOf(stand.url)).listTools(`Bearer ${goodToken}`))),
      );
      expect(lookAlike.httpStatus).toBe(400);
      expect(lookAlike.class).toBe("Failed");
    }),
  );
});

describe("hasBearerChallenge", () => {
  it("matches complete case-insensitive Bearer schemes in any challenge position", () => {
    expect(hasBearerChallenge("Bearer")).toBe(true);
    expect(hasBearerChallenge('bearer error="invalid_token"')).toBe(true);
    expect(hasBearerChallenge('Basic realm="mcp", Bearer error="invalid_token"')).toBe(true);
    expect(hasBearerChallenge('Basic realm="mcp", error="x", Bearer')).toBe(true);
  });

  it("rejects look-alike schemes, auth-params named bearer, and Bearer inside quoted strings", () => {
    expect(hasBearerChallenge("")).toBe(false);
    expect(hasBearerChallenge('Basic realm="mcp"')).toBe(false);
    expect(hasBearerChallenge('Bearer-Other realm="mcp"')).toBe(false);
    expect(hasBearerChallenge('Basic realm="mcp", Bearer-Other')).toBe(false);
    expect(hasBearerChallenge('Basic realm="mcp", bearer="true"')).toBe(false);
    expect(hasBearerChallenge('Basic realm="a, Bearer b"')).toBe(false);
    expect(hasBearerChallenge('Basic realm="a \\" , Bearer b"')).toBe(false);
  });
});
