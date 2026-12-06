import type { WorkspaceChoice, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { newRitualButtonTargetOf, outpostSentenceOf } from "../../src/rituals/newRitualButton";

const w_outpost = "w_outpost" as WorkspaceId;
const w_folderless = "w_folderless" as WorkspaceId;

const workspaces: ReadonlyArray<WorkspaceChoice> = [
  { id: w_outpost, name: "Garden", path: "/host/garden" },
  { id: w_folderless, name: "Study", path: null },
];

describe("what the New Ritual button opens", () => {
  it("opens the form for the channel's outpost, named by both its id and its folder", () => {
    expect(newRitualButtonTargetOf({ isTouch: false, outpostId: w_outpost, workspaces })).toEqual({
      kind: "create",
      originMissionId: null,
      outpostId: w_outpost,
      outpostPath: "/host/garden",
    });
  });

  it("names an outpost tied to no folder by its id alone, so the Ritual keeps its place", () => {
    expect(newRitualButtonTargetOf({ isTouch: false, outpostId: w_folderless, workspaces })).toEqual({
      kind: "create",
      originMissionId: null,
      outpostId: w_folderless,
      outpostPath: null,
    });
  });

  it("names no outpost for the Borderlands, which no folder names either", () => {
    expect(newRitualButtonTargetOf({ isTouch: false, outpostId: null, workspaces })).toEqual({
      kind: "create",
      originMissionId: null,
      outpostId: null,
      outpostPath: null,
    });
  });

  it("shows no button on a touch device, whatever channel it is", () => {
    expect(newRitualButtonTargetOf({ isTouch: true, outpostId: w_outpost, workspaces })).toBeNull();
    expect(newRitualButtonTargetOf({ isTouch: true, outpostId: null, workspaces })).toBeNull();
  });

  it("keeps the outpost's id while the listing has not said which folder, if any, it has", () => {
    expect(newRitualButtonTargetOf({ isTouch: false, outpostId: w_outpost, workspaces: [] })).toEqual({
      kind: "create",
      originMissionId: null,
      outpostId: w_outpost,
      outpostPath: null,
    });
  });
});

describe("what the form says about an outpost named by id", () => {
  it("names the outpost and says it has no folder", () => {
    expect(outpostSentenceOf(w_folderless, workspaces)).toBe("This Ritual starts in Study, an outpost with no folder.");
  });

  it("names an outpost that turns out to have a folder without calling it folderless", () => {
    expect(outpostSentenceOf(w_outpost, workspaces)).toBe("This Ritual starts in Garden.");
  });

  it("says only that the form was opened from an outpost while the listing cannot name it", () => {
    expect(outpostSentenceOf(w_folderless, [])).toBe("This Ritual starts in the outpost it was made in.");
  });
});
