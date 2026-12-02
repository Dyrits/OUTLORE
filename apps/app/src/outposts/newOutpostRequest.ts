import type { CreateOutpost, CreateRepositoryOutpost, RealmId } from "@outlore/contracts";
import { realmPlacementOf } from "../realms";

type Repository = Pick<typeof CreateRepositoryOutpost.Type, "parent" | "source">;

/** The request that makes a new Outpost in a Realm: tied to a folder or to none, or with a new repository. */
export const newOutpostRequestOf = ({
  allowDuplicateName,
  folder,
  name,
  realmId,
  repository,
}: {
  readonly allowDuplicateName: boolean;
  /** The folder of an Outpost without a new repository, or null to tie it to none. */
  readonly folder: string | null;
  readonly name: string;
  readonly realmId: RealmId | null;
  /** The new repository to make for the Outpost, or null for none. */
  readonly repository: Repository | null;
}): typeof CreateOutpost.Type | typeof CreateRepositoryOutpost.Type =>
  repository === null
    ? {
        _tag: "CreateOutpost",
        allowDuplicateName,
        name,
        path: folder,
        shouldAnswerOutcome: true,
        ...realmPlacementOf(realmId),
      }
    : { _tag: "CreateRepositoryOutpost", allowDuplicateName, name, ...repository, ...realmPlacementOf(realmId) };
