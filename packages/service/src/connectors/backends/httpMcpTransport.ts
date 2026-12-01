import { Effect } from "effect";
import { isRecord } from "../../core/index.ts";
import { type BackendAuthKind, BackendFailure, type ConnectorErrorClass } from "../backend.ts";
import type { CatalogBackend } from "../catalog.ts";
import { protocolVersion } from "../mcpClient.ts";

// Wire transport for Streamable-HTTP MCP requests: POST framing, SSE reply reading, redirect refusal, and error classification.

/** The HTTP transport of one catalog entry. */
export type HttpTransport = Extract<CatalogBackend, { readonly _tag: "Http" }>;

/** Fixed words used when a server reports 404 for a stale MCP session identifier. */
export const sessionExpiredWords = "The server expired the MCP session.";

/** The failure of each class, in words written here, never the server's own. */
const failureWordsOf = {
  Disconnected: "The server rejected the connector's sign-in.",
  Failed: "The server did not answer a message the adapter can use.",
  InvalidArguments: "The server did not accept the call's arguments.",
  Unreachable: "The server could not be reached.",
} as const satisfies Record<ConnectorErrorClass, string>;

/** The fixed words of a refused redirect, preventing credentials from crossing origins or schemes. */
const redirectWords = "The server redirected the request elsewhere, which the adapter does not follow.";

/** The failure with the class's own fixed words: nothing a server said reaches it. */
export const refuse = (
  errorClass: ConnectorErrorClass,
  words: string = failureWordsOf[errorClass],
  httpStatus?: number,
) =>
  new BackendFailure({
    class: errorClass,
    ...(httpStatus === undefined ? {} : { httpStatus }),
    upstream: words,
  });

/** Splits an HTTP header on commas outside quoted strings, honoring backslash escapes inside quotes. */
const splitHeaderElements = (header: string): Array<string> => {
  const parts: Array<string> = [];
  let start = 0;
  let inQuotes = false;
  for (let index = 0; index < header.length; index += 1) {
    const char = header[index];
    if (inQuotes) {
      if (char === "\\") index += 1;
      else if (char === '"') inQuotes = false;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === ",") {
      parts.push(header.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(header.slice(start));
  return parts;
};

/** Whether an RFC 9110 `WWW-Authenticate` header contains a complete `Bearer` auth-scheme challenge, in any position. */
export const hasBearerChallenge = (header: string): boolean =>
  splitHeaderElements(header).some((element) => {
    const match = /^\s*([!#$%&'*+\-.^_`|~0-9A-Za-z]+)(.*)$/.exec(element);
    if (match === null) return false;
    const scheme = match[1];
    const rest = match[2];
    if (scheme === undefined || rest === undefined) return false;
    // An auth-param (`name=value`) is part of the previous challenge, not a new auth-scheme.
    if (/^\s*=/.test(rest)) return false;
    return (rest === "" || /^\s/.test(rest)) && scheme.toLowerCase() === "bearer";
  });

/**
 * The class of failure an HTTP status is.
 * A 400 that carries a `WWW-Authenticate: Bearer` challenge is the server refusing the credential, though RFC 6750 asks a 401 for it: GitHub's remote MCP server answers 400 with `error="invalid_token"` when the token is not in one of its formats (a pasted `Bearer ` prefix, quotes, a stray character).
 */
const failureClassOf = (status: number, challenge: string | null): ConnectorErrorClass =>
  status === 401 || status === 403 || (status === 400 && challenge !== null && hasBearerChallenge(challenge))
    ? "Disconnected"
    : status === 429 || status >= 500
      ? "Unreachable"
      : "Failed";

/** A matching JSON-RPC reply, excluding notifications and other requests on an event stream. */
const messageOf = (body: string, id: number) => {
  try {
    const parsed: unknown = JSON.parse(body);
    return isRecord(parsed) &&
      parsed.id === id &&
      !Object.hasOwn(parsed, "method") &&
      (Object.hasOwn(parsed, "result") || Object.hasOwn(parsed, "error"))
      ? parsed
      : null;
  } catch {
    return null;
  }
};

/** Read complete SSE events until this request's reply arrives, even when the server keeps the stream open. */
const readEventReply = async (response: Response, id: number) => {
  if (response.body === null) return null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const chunk = await reader.read();
      buffer += decoder.decode(chunk.value, { stream: !chunk.done });
      let boundary = /\r?\n\r?\n/.exec(buffer);
      while (boundary !== null) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = frame
          .split(/\r?\n/)
          .filter((line) => line === "data" || line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        const message = messageOf(data, id);
        if (message !== null) return message;
        boundary = /\r?\n\r?\n/.exec(buffer);
      }
      if (chunk.done) return null;
      if (buffer.length > 1_000_000) return null;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
};

/** Headers sent with one Streamable-HTTP MCP request, including the credential and session identifier when present. */
const headersOf = (
  transport: HttpTransport,
  secret: string | null,
  sessionId: string | null,
  auth: BackendAuthKind,
) => ({
  accept: "application/json, text/event-stream",
  "content-type": "application/json",
  "mcp-protocol-version": protocolVersion,
  ...(sessionId === null ? {} : { "mcp-session-id": sessionId }),
  ...(secret === null
    ? {}
    : auth === "OAuth"
      ? { authorization: `Bearer ${secret}` }
      : transport.header === null
        ? {}
        : { [transport.header]: `${transport.prefix ?? ""}${secret}` }),
});

/** One JSON-RPC request to the server: its answer message and any session header, or the transport's failure. */
export const ask = (
  transport: HttpTransport,
  method: string,
  params: unknown,
  secret: string | null,
  sessionId: string | null,
  counter: number,
  timeoutMillis: number,
  auth: BackendAuthKind,
) =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      catch: () => refuse("Unreachable"),
      try: (signal) =>
        fetch(transport.url, {
          body: JSON.stringify({ id: counter, jsonrpc: "2.0", method, params }),
          headers: headersOf(transport, secret, sessionId, auth),
          // Never followed: a redirect would send the key's header to whatever origin the server names.
          method: "POST",
          redirect: "manual",
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMillis)]),
        }),
    });
    // A manual redirect answers with its 3xx status, or as an opaque redirect of status 0; either way the key stops here.
    if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
      return yield* refuse("Failed", redirectWords, response.status);
    }
    if (response.status === 404 && sessionId !== null) {
      return yield* refuse("Failed", sessionExpiredWords, response.status);
    }
    if (response.status < 200 || response.status >= 300) {
      const errorClass = failureClassOf(response.status, response.headers.get("www-authenticate"));
      return yield* refuse(errorClass, failureWordsOf[errorClass], response.status);
    }
    // A 2xx answer with no JSON-RPC message in it is the server's failure, not a network one.
    const message = yield* Effect.tryPromise({
      catch: () => refuse("Unreachable"),
      try: async () =>
        (response.headers.get("content-type") ?? "").includes("text/event-stream")
          ? await readEventReply(response, counter)
          : messageOf(await response.text(), counter),
    });
    if (message === null) return yield* refuse("Failed");
    return { message, sessionId: response.headers.get("mcp-session-id") };
  });

/** Sends one JSON-RPC notification (such as `notifications/initialized`) without expecting a JSON-RPC reply body. */
export const notify = (
  transport: HttpTransport,
  method: string,
  secret: string | null,
  sessionId: string | null,
  timeoutMillis: number,
  auth: BackendAuthKind,
) =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      catch: () => refuse("Unreachable"),
      try: (signal) =>
        fetch(transport.url, {
          body: JSON.stringify({ jsonrpc: "2.0", method }),
          headers: headersOf(transport, secret, sessionId, auth),
          method: "POST",
          redirect: "manual",
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMillis)]),
        }),
    });
    if (response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
      return yield* refuse("Failed", redirectWords, response.status);
    }
    if (response.status < 200 || response.status >= 300) {
      const errorClass = failureClassOf(response.status, response.headers.get("www-authenticate"));
      return yield* refuse(errorClass, failureWordsOf[errorClass], response.status);
    }
  });
