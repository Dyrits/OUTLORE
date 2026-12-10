import { Context } from "effect";

/** Where each provider account added in Outlore keeps its own folder (provider-accounts). */
export class AccountsRoot extends Context.Service<AccountsRoot, string>()("outlore/AccountsRoot") {}
