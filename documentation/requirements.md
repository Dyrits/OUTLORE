# Requirements

## Licensing

- **Fully open source**: all Outlore code is published under an OSI-approved open-source license.
  Source: the user. Reason: product decision.
- **Respect upstream licenses**: Outlore takes ideas from OpenBot, MausBot, Rerun, and Delta, and complies with each one's license and terms. No OpenBot code is included, because its PolyForm Noncommercial 1.0.0 license cannot be relicensed as open source; Delta is closed, so only its ideas are used; MausBot code, if used, keeps its Apache 2.0 license and notices, and nothing comes from its `enterprise/` folder, which is under a separate source-available license.
  Source: the user, and the upstream licenses. Reason: legal compliance.

## Budget

- **Nearly free to run**: running Outlore costs the project and each user nearly nothing beyond their own provider use; the project pays for no other user's infrastructure.
  Source: the user. Reason: an open-source project with no revenue cannot carry others' costs.
  Check: a single user's phone traffic fits within a free tier of the services it relies on.

## Privacy and data

- **Connector secrets stay on the host**: the keys, tokens, and MCP OAuth 2.1 sessions and refresh tokens of connectors ([ADR 0027](architecture-decision-record/0027-mcp-oauth-sessions-in-the-vault.md)) — alongside the API keys of API key accounts ([ADR 0029](architecture-decision-record/0029-api-key-accounts-keep-the-key-in-the-vault-and-hand-it-to-one-harness.md)) — are stored only in the Vault on the host, are never shown again after they are entered, and are never given to a model, a harness (an API key account's key excepted, see Comply with provider terms), a thread, a paired device or the relay, nor written to a conversation, journal, lore or log.
  A secret typed on a paired device crosses only the encrypted connection.
  Provider sign-ins stay with each harness (see Comply with provider terms).
  Source: the user, 2026-11-16 (CHG-0321). Reason: a connector's key gives access to the owner's own accounts.
- **Local data**: missions, threads, intel, and workspace contents stay on the user's computer; nothing leaves it except what a harness, provider, or connected service needs for the work, and the encrypted traffic to a paired device.
  Source: the user. Reason: product decision.
  Hosted multiplayer exception (CHG-0021): invited guests may receive shared mission conversations and results. The first hosted version keeps mission documents and data on the host. Future guest local copies require a separate design for their scope, synchronization, and retention. Removing access cannot erase information a guest has already saved or copied.
- **A diff is changed text kept locally**: the diff of a file a thread modified (action-approval, A modified file's diff) is text from the owner's files, so it stays on the user's computer, capped in size per file, never sent to a harness or a provider, read by a paired device only over the encrypted connection, and deleted with its thread; a whole file is never kept for it.
  Source: the user, 2026-11-19 (CHG-0531). Reason: Local data keeps workspace contents on the computer; a diff is a piece of them, kept only to show the owner what changed.
- **Price table read carries no owner data**: the local service's read of the model price table sends nothing about missions, workspaces, accounts, or the owner, and the owner can switch it off, leaving the price table shipped with Outlore.
  Source: the user, 2026-11-10 (CHG-0126). Reason: Local data allows only what a harness, provider, or connected service needs for the work; a price lookup is not needed for the work.
  Check: a test on the request the service sends for the price table, and the Workshop switch.
- **Update check carries no owner data**: the installed app's check for a newer release sends one HTTPS request for the repository's public release list, with the app's name and version in its user agent, and nothing about missions, workspaces, accounts, or the owner. The owner can switch checking off, and then the app makes no such request.
  Source: the user, 2026-11-13 (CHG-0266). Reason: Local data allows only what the work needs; looking for a new release is not needed for the work, so it is open and switchable.
  Check: a test on the request the updater sends, and the Updates switch.
- **Bring your own provider**: users connect their own provider subscriptions or API keys; Outlore resells no model use.
  Source: the user. Reason: product decision.
- **Comply with provider terms**: Outlore never offers a provider's sign-in as its own, nor collects, stores, or relays provider credentials or session tokens, apart from the API keys of API key accounts (the owner, 2026-11-27, [ADR 0029](architecture-decision-record/0029-api-key-accounts-keep-the-key-in-the-vault-and-hand-it-to-one-harness.md)): such a key is sealed in the Vault, entered once, never shown again, and handed only to the one harness process of its account; each harness signs in through its own unmodified tool and the provider's own flow, and the documentation states each provider's terms plainly. One bounded exception (2026-11-16, with the sandboxed OpenCode copy, CHG-0208): the service runs OpenCode's own `auth export` and holds its output in memory for the one `auth import` into the sandbox's per-account copy — never written by Outlore, never sent beyond that local import — and the owner accepted the refresh-token risk that copy carries.
  Source: the providers' terms (for example Anthropic's Claude Code legal and compliance page). Reason: a provider can limit or close accounts that break them.
- **End-to-end encrypted phone traffic**: any service relaying traffic between the computer and a paired device cannot read it.
  Source: the user. Reason: product decision.

## Safety

- **Approval per action**: a risky action runs only after the user's approval or under a standing permission the user granted. A single approval never carries over to another action or another thread, including the threads beneath it.
  Source: the user. Reason: product decision; standing permissions let threads run autonomously on what the user already trusts them with.
  Relaxed by the user on 2026-11-04 (CHG-0010): it read "a risky action runs only after the user's approval, and an approval never carries over to another action or another thread, including the threads beneath it". Reason: an assistant must be able to run without asking each time.

## Access

- **Single user**: one installation serves one user; sharing missions between people is out of scope for now.
  Source: the user. Reason: product scope.
- **Future multiplayer**: Outlore must eventually support both invited people joining one host's missions and people collaborating from their own installations. The first build may be single-user, but architecture and technical design must identify assumptions that would block either form before committing to them. The [hosted agreements](architecture.md#future-multiplayer-open-architecture-questions) define guest access, host execution and authority, spending, resource sharing, and data location (CHG-0014 and CHG-0016 through CHG-0021). Execution across installations and synchronization remain undesigned.
  Source: the user, 2026-11-04. Reason: multiplayer is a product goal, not a permanent exclusion.
- **Pair by QR code from anywhere**: a phone pairs by scanning one pairing code, and then reaches Outlore from any network.
  Source: the user. Reason: product decision.
- **Use from a browser with nothing installed**: a browser on any device, phone or computer, can use a host with nothing installed on that device; the threads, terminals, and folder work run on the host.
  Source: the user, 2026-11-14 (CHG-0282). Reason: the owner wants to use a host such as a Mac mini from any device without installing Outlore there.
- **Nothing else to install**: running Outlore and reaching a host from another device need nothing installed beyond Outlore and the harnesses it drives: no Tailscale, VPN, tunnel, or other tool.
  Source: the user, 2026-11-14 (CHG-0282). Reason: product decision; the user must not have to set up anything besides the app.
- **Host can outlive the desktop app**: at the owner's choice, a host keeps running after its desktop app closes and stays usable from browsers and paired devices; otherwise it starts and stops with the desktop app.
  Source: the user, 2026-11-14 (CHG-0282). Reason: a host such as a Mac mini must stay reachable without a window open on it.
- **A Realm stays on its host**: what a Realm shows and does comes only from its own host, and the app never falls back to another host when that one is unreachable: it shows the Realm as unreachable and offers a retry.
  Source: the user, 2026-12-01 (CHG-0863), with the device-pairing agreement that nothing is aimed at the wrong computer. Reason: a Realm is bound to one host, and acting on another computer's files by mistake is unsafe.
  Check: a test that an unreachable host's Realm opens no other host's content, in the desktop, web and phone apps.
- **Same features in every app**: no feature depends on the desktop shell; the desktop app, the web app, and later the mobile app offer the same features, and what concerns only the device in hand (its window, its icon) gets the nearest equivalent on each.
  Source: the user, 2026-11-14 (CHG-0282). Reason: a feature built in the desktop shell is one the web app cannot have.

## Releases

- **A published release is final, and every release raises the number**: a published release is never renamed, re-uploaded or published twice, and each release takes a higher number (`x.y.z`) than every release and version tag before it; the word after the number never counts. The release workflow refuses to publish otherwise.
  Source: the user, 2026-12-04 (CHG-0971). Reason: renaming 0.3.0-Alpha broke every updater, and for one number the stage words sort by the alphabet, so a new word can look older.
- **No compatibility promise before the stable release**: until the first stable release, saved data and settings are not guaranteed to carry over from one release to the next, and the README and each release's notes say so.
  Source: the user, 2026-11-13. Reason: the releases so far are prototypes, and users must not expect an upgrade to keep what they saved; compatibility is still kept where it can be (see the Stored data conventions).
- **Updates keep the host reachable**: installing an update restarts only Outlore, never the computer, and needs no sign-in; a host kept running in the background is reachable again afterwards with nobody at it.
  Source: the user, 2026-11-14 (CHG-0283). Reason: a host such as a Mac mini updated from a browser cannot be brought back by someone signing in at it.
- **Breaking changes are listed in the release notes**: every release's notes name its breaking changes, including any change that makes data or settings saved by an earlier release unreadable or different.
  Source: the user, 2026-11-13. Reason: a user upgrading must be able to see what will not carry over.
