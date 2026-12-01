# Proof: the GitHub connector offers no tools (CHG-0814)

Branch `mission/atlassian-mcp-access-17bda074`. Run from `packages/service`: `CI=1 bunx vitest run test/connectors/githubListing.test.ts`.
The test stands in for GitHub's remote MCP server over loopback, answering as its source and a live probe on 2026-12-01 show; no token was used.

## Claims

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| C1 | GitHub's remote server serves a `tools/list` with no MCP session, so the missing handshake is not the cause. | `github/github-mcp-server` `pkg/http/handler.go` builds its handler with `StreamableHTTPOptions{Stateless: true}`, and `modelcontextprotocol/go-sdk` `mcp/streamable.go` ignores a missing `Mcp-Session-Id` in that mode. The test "lists the tools of a well-formed token with no session" passes before and after the change (one request, no session header). | proven by source and the stand-in; not by a live listing |
| C2 | GitHub answers HTTP 400 with `WWW-Authenticate: Bearer error="invalid_token"` when the Authorization header's token is in no format of its own. | Live probe 2026-12-01 with no valid token: `Bearer invalid` gave 400 "Authorization header is badly formatted"; a `ghp_`-shaped or `github_pat_`-shaped fake gave 401 `invalid_token`; no header gave 401 `invalid_request`. `pkg/utils/token.go` strips `Bearer ` once, trims nothing, and accepts only `ghp_`, `github_pat_`, `gho_`, `ghu_`, `ghs_` or 40 lowercase hex. | proven (live and source) |
| C3 | The adapter classed that 400 as `Failed`, which the gateway keeps silent, so the connector stayed Ready with no tools; it now classes it `Disconnected`, and the card reads Needs connecting with its reason. | Tests "classes GitHub's 400 …" and "marks the connector Needs connecting, with its reason on the card …": both fail without the change (`expected 'Failed' to be 'Disconnected'`; the card stayed Ready) and pass with it. | proven (red, then green) |
| C4 | The 2026-11-27 diagnosis's D8 (a sessionless `tools/list` is rejected with 400) is not what GitHub does. | C1 and C2: the 400 is the token's format, and a well-formed token is served with no session. D8's mechanism stays unproven; its observation (Ready, no tools, no warning) was right. | corrected |
| C5 | A listing that fails with class `Failed` now puts one line in the thread. | Test "tells the thread when a listing fails …": fails without the change (no handover line), passes with it. | proven (red, then green) |
| C6 | The owner's stored token is the cause. | Not run: reading it is the owner's to allow. A token stored with a `Bearer ` prefix, a quote or a stray character gives exactly this symptom; a revoked or wrong-scope well-formed token gives 401, which already marked Needs connecting. | unconfirmed |
| C7 | A Charter card reason for a `Failed` listing. | Not built: the listing's failure is not stored, and a card reason needs a stored mark and its wording, which is a design decision (the `needs` mark means "connect again", which a `Failed` listing does not ask for). The thread's warning line covers the turn. | open |

## Reproduction

```bash
cd packages/service
CI=1 bunx vitest run test/connectors/githubListing.test.ts      # 4 passed
git diff <this change>^ -- src | git apply -R && CI=1 bunx vitest run test/connectors/githubListing.test.ts   # 3 failed, 1 passed
```

Live probe (no credential of the owner's; `<REDACTED>` stands for nothing: the strings are invented):

```bash
curl -s -i -X POST https://api.githubcopilot.com/mcp/ -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -H 'authorization: Bearer invalid' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'   # HTTP 400, www-authenticate: Bearer error="invalid_token"
```
