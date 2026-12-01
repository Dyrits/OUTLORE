import { Record, Schema } from "effect";
import { AccountId } from "./ids.ts";

// Harnesses and the provider accounts they sign in with (provider-accounts).

/** Whether a harness reads attached images: always, never yet, or decided per model from its model list (message-attachments). */
export type ImageInputSupport = "Supported" | "PerModel" | "Unsupported";

/** One harness's shared identity: its owner-facing label, usual model company, image support, and display order. */
export type HarnessDescriptor = {
  /** The usual model company when the model's own identifier names none. */
  readonly company: string;
  /** Whether the harness reads attached images: always, never yet, or per model from its model list. */
  readonly imageInput: ImageInputSupport;
  /** The harness's name as the owner reads it. */
  readonly label: string;
  /** The harness's position across pickers, Settings, and usage charts, lowest first. */
  readonly order: number;
};

/** Every harness's shared identity, keyed by wire name: the single source of truth for names, labels, companies, image support, and display order. */
export const harnessDescriptors = {
  // Antigravity fronts Google's Gemini models; GitHub Copilot fronts GitHub's; Devin fronts Cognition's.
  antigravity: { company: "Google", imageInput: "Supported", label: "Gemini (Antigravity)", order: 11 },
  claude: { company: "Anthropic", imageInput: "Supported", label: "Claude Code", order: 0 },
  // Hermes, Muse, Pi, Cline, and Cursor front several companies' models behind their own runtime, so each harness's name stands in for one.
  cline: { company: "Cline", imageInput: "Supported", label: "Cline", order: 9 },
  codex: { company: "OpenAI", imageInput: "PerModel", label: "Codex", order: 1 },
  copilot: { company: "GitHub", imageInput: "Supported", label: "GitHub Copilot", order: 8 },
  cursor: { company: "Cursor", imageInput: "Supported", label: "Cursor", order: 7 },
  devin: { company: "Cognition", imageInput: "Supported", label: "Devin", order: 10 },
  hermes: { company: "Hermes", imageInput: "Supported", label: "Hermes", order: 4 },
  muse: { company: "Muse", imageInput: "Supported", label: "Muse", order: 5 },
  opencode: { company: "OpenCode", imageInput: "Supported", label: "OpenCode", order: 2 },
  pi: { company: "Pi", imageInput: "Unsupported", label: "Pi", order: 6 },
  vibe: { company: "Mistral", imageInput: "Supported", label: "Mistral Vibe", order: 3 },
} as const satisfies Record<string, HarnessDescriptor>;

// Uses `.sort` on the fresh array returned by `Record.keys` because Hermes on Android lacks `Array.prototype.toSorted`.
/** Every harness, in the order pickers, Settings, and charts list them. */
export const harnessNames: ReadonlyArray<keyof typeof harnessDescriptors> = Record.keys(harnessDescriptors).sort(
  (current, next) => harnessDescriptors[current].order - harnessDescriptors[next].order,
);

/** The harness a thread runs on, derived from `harnessDescriptors` in display order (ADR 0008). */
export const HarnessName = Schema.Literals(harnessNames);
export type HarnessName = typeof HarnessName.Type;

/** Each harness's name as the owner reads it, derived from `harnessDescriptors`. */
export const harnessLabels: Record<HarnessName, string> = Record.map(
  harnessDescriptors,
  (descriptor) => descriptor.label,
);

/** Each harness's usual model company when the model's own identifier names none, derived from `harnessDescriptors`. */
export const harnessCompanies: Record<HarnessName, string> = Record.map(
  harnessDescriptors,
  (descriptor) => descriptor.company,
);

/** One model a key provider offers, by the identifier its endpoint takes. */
export type KeyProviderModel = { readonly id: string; readonly label: string };

/**
 * A provider an API key can be added for (provider-accounts, API key accounts): the harness that runs it, where its
 * endpoint is, and the models it lists, as its own documentation names them on 2026-11-27. The owner can change the
 * model list when an added account is made, since these names move often.
 */
export type KeyProvider = {
  /** The harness that runs this provider's models. */
  readonly harness: "claude";
  /** The endpoint the harness is pointed at, or null for the harness's own vendor. */
  readonly baseUrl: string | null;
  /** The provider's name as the owner reads it. */
  readonly label: string;
  /** The models offered by default; empty when the owner names them (OpenRouter lists hundreds). */
  readonly models: ReadonlyArray<KeyProviderModel>;
};

/** Every provider an API key can be added for, keyed by wire name: the single source of truth for pickers, Settings and launches. */
export const keyProviders = {
  anthropic: {
    baseUrl: null,
    harness: "claude",
    label: "Anthropic API",
    models: [
      { id: "claude-fable-5-2", label: "Fable 5.2" },
      { id: "claude-opus-5-5", label: "Opus 5.5" },
      { id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
      { id: "claude-haiku-5-5", label: "Haiku 5.5" },
    ],
  },
  deepseek: {
    baseUrl: "https://api.deepseek.com/anthropic",
    harness: "claude",
    label: "DeepSeek",
    models: [
      { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro" },
      { id: "deepseek-flash", label: "DeepSeek Flash" },
    ],
  },
  kimi: {
    baseUrl: "https://api.moonshot.ai/anthropic",
    harness: "claude",
    label: "Kimi",
    models: [
      { id: "kimi-k3.1-pro", label: "Kimi K3.1 Pro" },
      { id: "kimi-k3.1-pro-highspeed", label: "Kimi K3.1 Pro Highspeed" },
    ],
  },
  minimax: {
    baseUrl: "https://api.minimax.io/anthropic",
    harness: "claude",
    label: "MiniMax",
    models: [{ id: "MiniMax-M3.1-Flash", label: "MiniMax M3.1 Flash" }],
  },
  openrouter: { baseUrl: "https://openrouter.ai/api", harness: "claude", label: "OpenRouter", models: [] },
  qwen: {
    baseUrl: "https://coding-intl.dashscope.aliyuncs.com/apps/anthropic",
    harness: "claude",
    label: "Qwen (Alibaba)",
    models: [
      { id: "qwen3.5-plus", label: "Qwen 3.5 Plus" },
      { id: "qwen3-coder-next", label: "Qwen 3 Coder Next" },
    ],
  },
  zai: {
    baseUrl: "https://api.z.ai/api/anthropic",
    harness: "claude",
    label: "Z.ai",
    models: [
      { id: "glm-5.4", label: "GLM 5.4" },
      { id: "glm-5.3-flash", label: "GLM 5.3 Flash" },
    ],
  },
} as const satisfies Record<string, KeyProvider>;

/** The wire names of the providers an API key can be added for, in the order the owner reads them. */
export const keyProviderNames: ReadonlyArray<keyof typeof keyProviders> = Record.keys(keyProviders);
/** The provider an API key account is for, derived from `keyProviders`. */
export const KeyProviderName = Schema.Literals(keyProviderNames);
export type KeyProviderName = typeof KeyProviderName.Type;

/**
 * The effort a thread runs with, by the provider's own name for the level, such as "low", "xhigh", or OpenCode's
 * "none"; "default" leaves the model's own. The pickers offer only the levels the provider lists for the model.
 */
export const EffortChoice = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(40));
export type EffortChoice = typeof EffortChoice.Type;

/** One model a harness offers, by the identifier the harness takes. */
export const ModelOption = Schema.Struct({
  /**
   * The effort levels the provider offers for this model, lowest first, without "default"; absent or empty when the
   * model takes no effort or the harness does not say, and only the model's own default is offered.
   */
  efforts: Schema.optionalKey(Schema.Array(EffortChoice)),
  id: Schema.String,
  /** Whether the model reads images, when the harness says; absent when it does not (message-attachments). */
  inputsImages: Schema.optionalKey(Schema.Boolean),
  label: Schema.String,
});
export type ModelOption = typeof ModelOption.Type;

/** Whether an account's harness is signed in, as the harness's own status command says. */
export const SignInState = Schema.Literals(["SignedIn", "SignedOut", "Unknown"]);
export type SignInState = typeof SignInState.Type;

/**
 * One account a harness can sign in with: the computer's own sign-in (id null), or one added in Outlore,
 * which keeps its own folder for the harness's sign-in and sessions.
 */
export const AccountStatus = Schema.Struct({
  /** Who the harness says is signed in, such as an email or "ChatGPT", or null when it does not say. */
  detail: Schema.NullOr(Schema.String),
  id: Schema.NullOr(AccountId),
  /** The provider an API key account is for; absent for a sign-in account (and from an older host). */
  keyProvider: Schema.optionalKey(KeyProviderName),
  label: Schema.String,
  /**
   * The models this account's harness offers it, since what a subscription lists can differ from another's; absent
   * when it was not read (a signed-out account, an uninstalled harness, or a host older than this field), and the
   * harness's own list stands then.
   */
  models: Schema.optionalKey(Schema.Array(ModelOption)),
  signIn: SignInState,
});
export type AccountStatus = typeof AccountStatus.Type;

/** One harness as the pickers and Settings list it. */
export const HarnessInfo = Schema.Struct({
  accounts: Schema.Array(AccountStatus),
  /** The models the harness offers, none when it cannot list them; no entry stands for "the harness's own default". */
  models: Schema.Array(ModelOption),
  name: HarnessName,
  /** Why the harness cannot run, such as not being installed, or null. */
  problem: Schema.NullOr(Schema.String),
  /** Whether the owner can add accounts beside the computer's own sign-in; false when the harness takes only that one. An older host omits it, which reads as true. */
  supportsAddedAccounts: Schema.optionalKey(Schema.Boolean),
  /** The newer version the harness's own release channel offers, or null when it is up to date or the latest is not known. */
  update: Schema.NullOr(Schema.String),
  /** The installed version, or null when it was not found. */
  version: Schema.NullOr(Schema.String),
});
export type HarnessInfo = typeof HarnessInfo.Type;

/** Every harness, in a fixed order. */
export const HarnessList = Schema.Struct({ harnesses: Schema.Array(HarnessInfo) });
export type HarnessList = typeof HarnessList.Type;
