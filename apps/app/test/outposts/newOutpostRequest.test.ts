import { RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { newOutpostRequestOf, repositorySourceOf } from "../../src/outposts/newOutpostRequest";

const forge = RealmId.make("forge");
const named = { allowDuplicateName: false, folder: "/code/garden", name: "Garden", realmId: forge };

describe("asking the host for a new Outpost", () => {
  it("makes an Outpost of a folder in the Realm named", () => {
    expect(newOutpostRequestOf({ ...named, repository: null })).toEqual({
      _tag: "CreateOutpost",
      allowDuplicateName: false,
      name: "Garden",
      path: "/code/garden",
      realmId: forge,
      shouldAnswerOutcome: true,
    });
  });

  it("makes an Outpost with a new repository in the Realm named", () => {
    expect(
      newOutpostRequestOf({ ...named, repository: { parent: "/code/garden", source: { _tag: "Project" } } }),
    ).toEqual({
      _tag: "CreateRepositoryOutpost",
      allowDuplicateName: false,
      name: "Garden",
      parent: "/code/garden",
      realmId: forge,
      source: { _tag: "Project" },
    });
  });

  it("names no Realm when none is known", () => {
    expect(newOutpostRequestOf({ ...named, realmId: null, repository: null })).not.toHaveProperty("realmId");
  });
});

describe("where a Git repository is cloned from", () => {
  it("reads owner/repo as a GitHub repository", () => {
    expect(repositorySourceOf(" dyrits/out.lore ")).toEqual({ _tag: "GitHub", repository: " dyrits/out.lore " });
  });

  it.each(["https://host/owner/repo.git", "git@host:owner/repo.git", "github.com/owner/repo", "owner/..", ""])(
    "reads %j as a Git URL, for the host to judge",
    (url) => {
      expect(repositorySourceOf(url)).toEqual({ _tag: "GitUrl", url });
    },
  );
});
