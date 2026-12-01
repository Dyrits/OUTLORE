import type { WorkspaceChoice } from "@outlore/contracts";

/**
 * The outposts tied to a folder, by name. A quest is placed by its outpost's folder, so an outpost tied to no folder is not
 * offered where a quest starts or is proposed yet (CHG-0161, decision record 0015).
 */
export const tiedOutpostsOf = (outposts: ReadonlyArray<WorkspaceChoice>) =>
  outposts
    .filter((outpost): outpost is WorkspaceChoice & { readonly path: string } => outpost.path !== null)
    .sort((current, next) => current.name.localeCompare(next.name));
