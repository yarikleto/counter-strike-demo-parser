import { describe, it, expect } from "vitest";
import type { Entity } from "../../../src/entities/Entity.js";
import type { Player } from "../../../src/state/Player.js";
import {
  PurchaseTracker,
  purchaseFromEvent,
  type ItemPurchasedEvent,
} from "../../../src/state/PurchaseTracker.js";

const ITEMS = [7, 16, 43, 46, 48, 51];

function setup({ userId = 10, team = 2 } = {}) {
  const counts = new Map<number, number>();
  const state = { userId, held: [] as number[] };
  const serverClass = {
    className: "CCSPlayer",
    flattenedProps: ITEMS.map((id) => ({
      prop: { varName: String(id).padStart(3, "0") },
      sourceTableName: "m_iWeaponPurchasesThisRound",
    })),
  };
  const entity = {
    id: 1,
    serverClass,
    prop: (i: number) => counts.get(i),
  } as unknown as Entity;
  const player = {
    slot: 1,
    team,
    get userId() {
      return state.userId;
    },
    get weapons() {
      return state.held.map((itemDefIndex) => ({ itemDefIndex }));
    },
  } as unknown as Player;
  const tracker = new PurchaseTracker(() => player);
  const set = (item: number, count: number) => counts.set(ITEMS.indexOf(item), count);
  return {
    tracker,
    state,
    set,
    create: () => tracker.onCreate(entity, 0),
    update(item: number, count: number, tick = 1) {
      set(item, count);
      tracker.onUpdate(entity, tick, [ITEMS.indexOf(item)]);
    },
    flush() {
      const out: ItemPurchasedEvent[] = [];
      tracker.flush((e) => out.push(e));
      return out.map(({ tick, item, itemDefIndex }) => ({ tick, item, itemDefIndex }));
    },
  };
}

describe("PurchaseTracker", () => {
  it("reports one purchase per step of a counter, once", () => {
    const t = setup();
    t.create();
    t.update(43, 2, 5);
    const flashbang = { tick: 5, item: "flashbang", itemDefIndex: 43 };
    expect(t.flush()).toEqual([flashbang, flashbang]);
    expect(t.flush()).toEqual([]);
  });

  it("counts again after the round reset the counters", () => {
    const t = setup();
    t.create();
    t.update(7, 1);
    t.update(7, 0);
    t.update(7, 1);
    expect(t.flush().map((e) => e.item)).toEqual(["ak47", "ak47"]);
  });

  it("ignores purchases made before the player was first seen", () => {
    const t = setup();
    t.set(51, 1);
    t.create();
    expect(t.flush()).toEqual([]);
    t.update(51, 2);
    expect(t.flush().map((e) => e.item)).toEqual(["vesthelm"]);
  });

  it("does not repeat purchases when the same user's entity is created again", () => {
    const t = setup();
    t.create();
    t.update(7, 1);
    t.flush();
    t.create();
    expect(t.flush()).toEqual([]);
  });

  it("starts over when another user takes the slot", () => {
    const t = setup();
    t.create();
    t.state.userId = 11;
    t.set(7, 1);
    t.create();
    expect(t.flush()).toEqual([]);
  });

  it("tells an M4A1-S from an M4A4 by what the buyer holds", () => {
    const t = setup({ team: 3 });
    t.create();
    t.update(16, 1);
    t.state.held = [60];
    expect(t.flush()).toEqual([{ tick: 1, item: "m4a1_silencer", itemDefIndex: 60 }]);
    t.update(16, 2);
    t.state.held = [16];
    expect(t.flush()).toEqual([{ tick: 1, item: "m4a1", itemDefIndex: 16 }]);
  });

  it("does not report what the game counts when a round starts", () => {
    const t = setup();
    t.create();
    t.update(43, 1);
    t.update(46, 1);
    t.update(48, 1); // a carried molotov counts as both fire grenades
    t.tracker.onRoundStart();
    expect(t.flush()).toEqual([]);
    // The same tick's counts are remembered, so the next purchase is one step.
    t.update(43, 2, 9);
    expect(t.flush()).toEqual([{ tick: 9, item: "flashbang", itemDefIndex: 43 }]);
  });

  it.each([
    [46, "molotov"],
    [48, "incgrenade"],
  ])("names fire grenade %i %s, whatever the buyer's team", (id, item) => {
    for (const team of [2, 3]) {
      const t = setup({ team });
      t.create();
      t.update(id, 1);
      expect(t.flush().map((e) => e.item)).toEqual([item]);
    }
  });
});

describe("PurchaseTracker with counters in the middle of the schema", () => {
  it("finds counter changes among other props and ignores updates without any", () => {
    const names = ["m_iHealth", "007", "043", "m_flCycle"];
    const serverClass = {
      className: "CCSPlayer",
      flattenedProps: names.map((varName) => ({
        prop: { varName },
        sourceTableName: /^\d/.test(varName) ? "m_iWeaponPurchasesThisRound" : "DT_CSPlayer",
      })),
    };
    const values = [100, 0, 0, 0];
    const entity = { id: 1, serverClass, prop: (i: number) => values[i] } as unknown as Entity;
    const tracker = new PurchaseTracker(() => ({ userId: 1, team: 2, weapons: [] }) as never);
    const items: string[] = [];
    tracker.onCreate(entity, 0);
    values[2] = 1;
    // Neither list mentions counter 2, so its new value must not be noticed.
    tracker.onUpdate(entity, 1, [0, 3]);
    tracker.onUpdate(entity, 1, []);
    tracker.flush((e) => items.push(e.item));
    expect(items).toEqual([]);
    tracker.onUpdate(entity, 2, [0, 2, 3]);
    tracker.flush((e) => items.push(e.item));
    expect(items).toEqual(["flashbang"]);
  });
});

describe("purchaseFromEvent", () => {
  it.each([
    ["weapon_ak47", "ak47", 7],
    ["item_assaultsuit", "vesthelm", 51],
    ["item_defuser", "defuser", 55],
    ["weapon_unheard_of", "unheard_of", 0],
  ])("maps %s to %s", (eventName, item, itemDefIndex) => {
    const player = {} as Player;
    expect(purchaseFromEvent(eventName, player, 3)).toEqual({
      tick: 3,
      player,
      item,
      itemDefIndex,
    });
  });
});
