import { describe, expect, it } from "vitest";
import { resolveGameEvent } from "../../../src/state/GameEventReferences.js";
import type { GameEventLookup } from "../../../src/state/GameEventReferences.js";
import type { Player } from "../../../src/state/Player.js";

const lookup = {
  entities: { get: (id: number) => `entity ${id}` },
  playerByUserId: (id: number) => (id === 0 ? undefined : (`user ${id}` as unknown as Player)),
  playerByAccountId: (id: number) => `account ${id}` as unknown as Player,
  playerBySteamId64: (id: string) => `steam ${id}` as unknown as Player,
  playerBySlot: (slot: number) => `slot ${slot}` as unknown as Player,
} as unknown as GameEventLookup;

const resolve = (data: Record<string, unknown>): Record<string, unknown> => {
  const references = resolveGameEvent({ name: "x", eventId: 1, tick: 0, data } as never, lookup);
  return Object.fromEntries(Object.entries(references).filter(([, v]) => v !== undefined));
};

describe("resolveGameEvent", () => {
  it("finds the players of a kill, the weapon and its finish", () => {
    // A made-up item id: 0xf…, paint kit 282, AK-47.
    const fauxItemId = ((0xf0000000n << 32n) | (282n << 16n) | 7n).toString();
    expect(
      resolve({
        userid: 3,
        attacker: 4,
        assister: 0,
        weapon_fauxitemid: fauxItemId,
        weapon_originalowner_xuid: "76561198000000001",
      }),
    ).toMatchObject({
      player: "user 3",
      attacker: "user 4",
      item: { itemDefIndex: 7, className: "weapon_ak47", displayName: "AK-47" },
      paintKit: { displayName: "Redline" },
      originalOwner: "steam 76561198000000001",
    });
  });

  it("does not take a bot for the owner of a weapon without one", () => {
    expect(resolve({ weapon_originalowner_xuid: "0" })).toEqual({});
    expect(resolve({ weapon_originalowner_xuid: "" })).toEqual({});
  });

  it.each([
    [{ entityid: 70 }, { entity: "entity 70" }],
    [{ entindex: 71 }, { entity: "entity 71" }],
    [{ otherid: 72 }, { entity: "entity 72" }],
    [{ hostage: 73 }, { entity: "entity 73" }],
    [{ entityid: 0 }, {}],
    [
      { userid: 1, botid: 2 },
      { player: "user 1", bot: "user 2" },
    ],
    [{ accountid: 39734273 }, { player: "account 39734273" }],
    [{ funfact_player: 5 }, { player: "slot 5" }],
    [{ timelimit: 3 }, {}],
  ])("resolves %j", (data, expected) => {
    expect(resolve(data)).toEqual(expected);
  });

  it("finds the item of a definition index", () => {
    expect(resolve({ defindex: 507 })).toMatchObject({ item: { displayName: "Karambit" } });
    expect(resolve({ defindex: 65000 })).toEqual({});
  });
});
