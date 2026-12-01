import type { WorkspaceChoice } from "@outlore/contracts";

/** A folder's final segment, accepting both desktop path separators. */
export const folderNameOf = (path: string) =>
  path
    .split(/[\\/]/)
    .filter((part) => part !== "")
    .at(-1) ?? path;

/** Whether a different active outpost already carries the proposed label. */
export const hasOutpostNameCollision = (
  name: string,
  outposts: ReadonlyArray<WorkspaceChoice>,
  exceptId: string | null = null,
) =>
  outposts.some(
    (outpost) => outpost.id !== exceptId && outpost.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );

/** Distinguishes duplicate active folder-outpost labels while leaving unique and untied labels alone. */
export const outpostLabelOf = (outpost: WorkspaceChoice, outposts: ReadonlyArray<WorkspaceChoice>): string => {
  if (outpost.path === null || !hasOutpostNameCollision(outpost.name, outposts, outpost.id)) return outpost.name;
  const parts = outpost.path.split(/[\\/]/).filter((part) => part !== "");
  return `${outpost.name} · ${parts.at(-2) ?? outpost.path}`;
};
