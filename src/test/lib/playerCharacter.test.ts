import { describe, expect, it } from "vitest";
import {
  encodePlayerCharacterMetadata,
  parsePlayerCharacterMetadata,
  stripPlayerCharacterMetadata,
} from "@/lib/playerCharacter";
import { parsePlayerCharacter } from "@/lib/actor";

describe("private player character metadata", () => {
  it("returns an empty known-werewolf list for an unannotated character", () => {
    expect(parsePlayerCharacterMetadata("t02").knownWerewolfPlayerIds).toEqual([]);
  });

  it("round-trips a Dog-Wolf owner role and objective effects", () => {
    const character = encodePlayerCharacterMetadata("a02", {
      ownerRole: "e02",
      ownerPlayerId: "owner-player",
      objectiveRole: "a01",
      objectiveEffects: ["evil_being", "lover"],
      dogActorCopiedRole: "v16",
      prophecyRetainedUntilNight: 4,
      knownWerewolfPlayerIds: ["wolf-one", "wolf-two"],
    });
    expect(stripPlayerCharacterMetadata(character)).toBe("a02");
    expect(parsePlayerCharacterMetadata(character)).toEqual({
      ownerRole: "e02",
      ownerPlayerId: "owner-player",
      objectiveRole: "a01",
      objectiveEffects: ["evil_being", "lover"],
      dogActorCopiedRole: "v16",
      prophecyRetainedUntilNight: 4,
      knownWerewolfPlayerIds: ["wolf-one", "wolf-two"],
    });
    expect(parsePlayerCharacter(character).baseRole).toBe("a02");
  });

  it("ignores malformed prophecy retention metadata", () => {
    expect(parsePlayerCharacterMetadata("v18|prophecyUntil=tomorrow").prophecyRetainedUntilNight).toBeUndefined();
    expect(parsePlayerCharacterMetadata("v18|prophecyUntil=-2").prophecyRetainedUntilNight).toBeUndefined();
  });

  it("treats unknown role IDs as unavailable in saved character metadata", () => {
    const metadata = parsePlayerCharacterMetadata("a02|owner=v99&objectiveRole=toString&dogActorCopy=missing");
    expect(metadata).toMatchObject({ ownerRole: null, objectiveRole: null, dogActorCopiedRole: null });
    expect(parsePlayerCharacter("a04:toString").baseRole).toBeNull();
    expect(parsePlayerCharacter("a01:v99").displayRole).toBeNull();
  });

  it("keeps Actor identity parsing intact when metadata is present", () => {
    const character = encodePlayerCharacterMetadata("a04:a02", {
      ownerRole: "v03",
      ownerPlayerId: "owner",
      objectiveRole: "v03",
      dogActorCopiedRole: null,
    });
    expect(parsePlayerCharacter(character)).toMatchObject({
      baseRole: "a04",
      displayRole: "a02",
      actorCopiedRole: "a02",
    });
  });

  it("normalizes legacy Portuguese objective effect metadata", () => {
    expect(parsePlayerCharacterMetadata("a02|objectives=namorado")).toMatchObject({
      objectiveEffects: ["lover"],
    });
  });
});
