import { ThreadPermissionMode as PermissionModes, type ThreadPermissionMode } from "@outlore/contracts";

// The four permission modes, named alike wherever the owner chooses them (action-approval, Permission modes; CHG-0617):
// the Workshop's default and the composer's per-thread choice.

/** The labels of the four permission modes, shared by the Workshop and the composer. */
export const permissionModeLabels = {
  Auto: "Auto",
  AutoAcceptEdits: "Auto-accept edits",
  FullAccess: "Full access",
  Supervised: "Supervised",
} as const satisfies Record<ThreadPermissionMode, string>;

/** The four modes, in the order the pickers list them. */
export const permissionModeOptions = PermissionModes.literals;

/** What each mode means for a thread, shown under the Workshop's choice. */
export const permissionModeDescriptions = {
  Auto: "Sandbox-covered commands and edits inside the workspace run without asking; everything else asks.",
  AutoAcceptEdits: "Edits inside the workspace run without asking; commands and everything else asks.",
  FullAccess:
    "Every thread you open runs with its harness's requests approved automatically, including errands other threads open, and commands may leave the sandbox. Outlore's own approvals, such as publishing, still ask.",
  Supervised: "Commands and edits the harness submits for approval each ask.",
} as const satisfies Record<ThreadPermissionMode, string>;
