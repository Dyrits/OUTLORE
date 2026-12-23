import { Match } from "effect";
import type { Request, RequestTag } from "./requests.ts";

/** The authenticated transport identity accompanying an owner request. */
export type RequestSource = {
  readonly deviceId?: string | null;
  readonly isPairedDevice: boolean;
};

const shared = Object.assign(() => null, { isHostOnly: false, isPairedOnly: false });
const hostOnly = Object.assign(() => null, { isHostOnly: true, isPairedOnly: false });
/** A request only a paired device makes about itself, such as a phone's answer: the host's own window cannot send it. */
const pairedOnly = Object.assign(() => null, { isHostOnly: false, isPairedOnly: true });

/** One request rule: its source restriction and the folder it names, in a single line. */
const rule = <Tag extends RequestTag>(
  isHostOnly: boolean,
  folder: (request: Extract<Request, { _tag: Tag }>) => string | null,
) => Object.assign(folder, { isHostOnly, isPairedOnly: false });

type SourceRules = {
  readonly [Tag in RequestTag]: ((request: Extract<Request, { _tag: Tag }>) => string | null) & {
    readonly isHostOnly: boolean;
    readonly isPairedOnly: boolean;
  };
};

/** Each request explicitly declares its source restriction and the folder it names. */
export const requestSourceRules = {
  AddAccount: shared,
  AddAttachment: shared,
  AddBrowsableRoot: rule(true, (given) => given.path),
  AddCredit: shared,
  AddHost: hostOnly,
  AddJournalEntry: shared,
  AddKeyAccount: shared,
  AnswerChoices: shared,
  AnswerPhoneCall: pairedOnly,
  AnswerQuestion: shared,
  AnswerSuggestion: rule(false, (given) =>
    Match.valueTags(given.answer, {
      Aside: () => null,
      Continue: () => null,
      KeepHere: () => null,
      NewMission: (answer) => answer.outpostPath ?? null,
    }),
  ),
  ArchiveOutpost: shared,
  ArchiveThread: shared,
  BrowseFolders: rule(false, (given) => given.path),
  ChangeCompanionPreset: shared,
  ChangeSettings: shared,
  ChangeThreadRunner: shared,
  ChooseAppleApps: shared,
  CloseTerminal: shared,
  CreateFolder: rule(false, (given) => given.parent),
  CreateOutpost: rule(false, (given) => given.path),
  CreatePairingCode: hostOnly,
  CreateRealm: shared,
  CreateRepositoryOutpost: rule(false, (given) => given.parent),
  CreateRitual: rule(false, (given) => given.workspacePath),
  DeleteIntel: shared,
  DeleteRealm: shared,
  DeleteRitual: shared,
  DeleteThread: shared,
  DiscardAttachment: shared,
  DisconnectDevice: hostOnly,
  EditIntel: shared,
  EditQueuedMessage: shared,
  EndMission: shared,
  EraseRealm: shared,
  FindArchivedOutpost: rule(false, (given) => given.path),
  ForceUpdateHost: shared,
  InstallConnector: shared,
  InstallHarness: shared,
  InterruptThread: shared,
  ListArchivedOutposts: shared,
  ListArchivedRealms: shared,
  ListCompanions: shared,
  ListConnectors: shared,
  ListHarnesses: shared,
  ListHosts: hostOnly,
  ListIntel: shared,
  ListMentionables: shared,
  ListMissions: shared,
  ListModelEfforts: shared,
  ListOpenQuestions: shared,
  ListRealms: shared,
  ListRituals: shared,
  ListSkills: rule(false, (given) => given.workspacePath),
  ListWorkspaceEntries: rule(false, (given) => given.workspacePath),
  MarkThreadDone: shared,
  MarkThreadRead: shared,
  MoveQuest: shared,
  // The folder a paired device's terminal names is checked against the reachable roots, like every folder it names.
  OpenTerminal: rule(false, (given) => given.cwd),
  OpenThread: shared,
  PinIntel: shared,
  PinOutpost: shared,
  PreviewDeletion: shared,
  PreviewEnding: shared,
  PreviewOutpostArchive: shared,
  PreviewRealmDelete: shared,
  PreviewStartingContext: shared,
  PutSecret: shared,
  ReadAccountBudgets: shared,
  ReadAttachment: shared,
  ReadBudget: shared,
  ReadChannelRequests: shared,
  ReadChronicle: shared,
  ReadConnectorChoices: shared,
  ReadDictation: shared,
  ReadFileDiff: shared,
  ReadGuildHallRecap: shared,
  ReadGuildmaster: shared,
  ReadHostName: shared,
  ReadHostUpdate: shared,
  ReadInbox: shared,
  ReadIntelHistory: shared,
  ReadJournal: shared,
  ReadMission: shared,
  ReadPermissions: shared,
  ReadPriceStatus: shared,
  ReadRealmActivity: shared,
  ReadRemoteAccess: hostOnly,
  ReadRitual: shared,
  ReadSettings: shared,
  ReadStartChoices: shared,
  ReadStatusRows: shared,
  ReadThreadAnchors: shared,
  ReadThreadPanel: shared,
  ReadThreadTree: shared,
  ReadUsage: shared,
  ReadVault: shared,
  RefreshPrices: shared,
  RemoveAccount: shared,
  RemoveBrowsableRoot: rule(true, (given) => given.path),
  RemoveConnector: shared,
  RemoveHost: hostOnly,
  RemovePermission: shared,
  RemoveQueuedMessage: shared,
  RemoveSecret: shared,
  RenameAccount: shared,
  RenameHost: shared,
  RenameMission: shared,
  RenameOutpost: shared,
  RenameOwnAccount: shared,
  ReopenMission: shared,
  ReopenThread: shared,
  ReorderOutposts: shared,
  ReorderRealms: shared,
  ReplaceAccountKey: shared,
  ReplaceSecret: shared,
  ReplyToMessage: shared,
  RequestApplePermission: hostOnly,
  ResizeTerminal: shared,
  ResolveChatter: shared,
  ResolveIntelChange: shared,
  ResolveIntelProposal: shared,
  RestoreIntel: shared,
  RestoreOutpost: shared,
  RestoreRealm: shared,
  RestoreThread: shared,
  ResumeThread: shared,
  RetryThread: shared,
  RewriteBriefing: shared,
  RunRitual: shared,
  SaveIntel: shared,
  SearchErrands: shared,
  SearchFolders: shared,
  SendMessage: shared,
  SetAccountBudget: shared,
  SetConnectorSwitch: shared,
  SetConnectorTool: shared,
  SetMissionBudget: shared,
  SetPhoneTools: pairedOnly,
  SetQuestAnswers: shared,
  SetRemoteAccess: hostOnly,
  SetThreadBackups: shared,
  SetThreadPermissionMode: shared,
  ShareCompanionFrame: shared,
  SignInAccount: shared,
  SignInConnector: hostOnly,
  StartEmptyQuest: shared,
  StartMission: rule(false, (given) => given.workspacePath),
  SteerQueuedMessage: shared,
  StopAtBudget: shared,
  StopThread: shared,
  SwitchAtBudget: shared,
  TranscribeDictation: shared,
  UndoIntelChange: shared,
  UnsteerQueuedMessage: shared,
  UpdateHarness: shared,
  UpdateHost: shared,
  UpdateRealm: shared,
  UpdateRitual: shared,
  UpdateSettings: shared,
  UseOwnRelay: hostOnly,
  UseSharedRelay: hostOnly,
  VerifyClaudeVaultDenial: shared,
  VisitGuildHall: shared,
  // The loopback window asks it for this computer's Realms while a remote host is selected; a paired device for its host's.
  WatchRealms: shared,
  WidenPermission: shared,
  WriteTerminalInput: shared,
} satisfies SourceRules;

/** Request tags refused before a paired device reaches a handler, derived from the request rules. */
export const hostOnlyRequestTags = Object.entries(requestSourceRules)
  .filter(([, rule]) => rule.isHostOnly)
  .map(([tag]) => tag);

/** Request tags the host's own window, a thread and Chronicler may not send: a phone's answers about itself. */
export const pairedOnlyRequestTags = Object.entries(requestSourceRules)
  .filter(([, rule]) => rule.isPairedOnly)
  .map(([tag]) => tag);

/** The source restriction and named folder for one decoded request. */
export const sourceRulesOf = (request: Request) => ({
  folder: Match.valueTags(request, requestSourceRules),
  isHostOnly: requestSourceRules[request._tag].isHostOnly,
  isPairedOnly: requestSourceRules[request._tag].isPairedOnly,
});

/** Why a request is refused for the source it comes from; null when that source may send it. */
export const sourceRefusalOf = (source: RequestSource, request: Request): string | null => {
  const { isHostOnly, isPairedOnly } = sourceRulesOf(request);
  if (source.isPairedDevice && isHostOnly) return "Only the host itself can do this.";
  if (!source.isPairedDevice && isPairedOnly) return "Only a paired device can do this.";
  return null;
};
