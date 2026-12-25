/**
 * Detects purchases from the players' networked purchase counters.
 *
 * GOTV demos do not carry the `item_purchase` game event (0 occurrences on
 * every real demo tested). What they do carry is
 * `CCSPlayer.m_iWeaponPurchasesThisRound`: one counter per item, reset every
 * round. A counter that goes up is a purchase, except in the tick a round
 * starts: there the game counts what players still carry or get for free, so
 * that it falls under the purchase limits. On six real matches none of those
 * 907 counts cost money, and all 8697 others did.
 *
 * The counters know only the base weapon of a loadout slot (an M4A1-S counts
 * as an M4A4, a USP-S as a P2000), so a purchase is reported at the end of
 * its tick, when the weapon is in the buyer's inventory and tells which of
 * the two it was.
 */
import type { Entity } from "../entities/Entity.js";
import type { ServerClass } from "../datatables/ServerClass.js";
import { propsOfTable } from "../entities/propIndex.js";
import type { Player } from "./Player.js";
import { itemDefIndexForWeaponName, weaponNameForItemDefIndex } from "../enums/ItemDefinition.js";

const PURCHASES_TABLE = "m_iWeaponPurchasesThisRound";

/** Payload of the parser's `itemPurchased` event. */
export interface ItemPurchasedEvent {
  /** Tick of the purchase. */
  readonly tick: number;
  /** The buyer: a live overlay, like the players of other events. */
  readonly player: Player;
  /** Item name without prefix, e.g. `"ak47"`, `"vesthelm"`, `"defuser"`. */
  readonly item: string;
  /** Item definition index, e.g. 7 for the AK-47; 0 if unknown. */
  readonly itemDefIndex: number;
}

/** Equipment without a weapon entity, named as in `item_pickup` events. */
const EQUIPMENT: Readonly<Record<number, string>> = {
  50: "vest",
  51: "vesthelm",
  52: "heavyassaultsuit",
  55: "defuser",
};

/** Base weapon -> weapons a player can equip in its loadout slot instead. */
const VARIANTS: Readonly<Record<number, readonly number[]>> = {
  1: [64], // Desert Eagle -> R8 Revolver
  3: [63], // Five-SeveN -> CZ75-Auto
  16: [60], // M4A4 -> M4A1-S
  30: [63], // Tec-9 -> CZ75-Auto
  32: [61], // P2000 -> USP-S
  33: [23], // MP7 -> MP5-SD
};

interface Pending {
  readonly tick: number;
  readonly player: Player;
  readonly itemDefIndex: number;
}

export class PurchaseTracker {
  /** Item definition index by flat-prop index of its counter, per class. */
  private readonly itemByPropIndex = new WeakMap<ServerClass, ReadonlyMap<number, number>>();
  /** Lowest and highest flat-prop index of any counter, for `rangeClass`. */
  private rangeClass: ServerClass | undefined;
  private rangeFirst = 0;
  private rangeLast = 0;
  /** Last seen counters by entity id, with the user they belonged to. */
  private readonly seen = new Map<
    number,
    { userId: number | undefined; counts: Map<number, number> }
  >();
  private pending: Pending[] = [];
  private roundStarted = false;

  /** `playerOf` returns the overlay of a player entity. */
  constructor(private readonly playerOf: (entity: Entity) => Player) {}

  /** Whether the demo's schema has the counters at all (very old demos do not). */
  supports(serverClass: ServerClass): boolean {
    return this.itemsOf(serverClass).size > 0;
  }

  /**
   * A player entity appeared. Purchases already on its counters were made
   * before we could see them, unless the same user was here a moment ago.
   */
  onCreate(entity: Entity, tick: number): void {
    const { userId } = this.playerOf(entity);
    const before = this.seen.get(entity.id);
    if (before !== undefined && before.userId === userId) {
      this.compare(entity, tick, this.itemsOf(entity.serverClass).keys());
      return;
    }
    const counts = new Map<number, number>();
    for (const index of this.itemsOf(entity.serverClass).keys()) {
      const count = entity.prop(index);
      if (typeof count === "number" && count > 0) counts.set(index, count);
    }
    this.seen.set(entity.id, { userId, counts });
  }

  /**
   * A player entity changed; `changed` lists the flat-prop indices written, in
   * ascending order. Runs for every player update of the demo (a million per
   * match), hardly any of which touch a counter, so it only checks whether
   * the list reaches into the block of counters.
   */
  onUpdate(entity: Entity, tick: number, changed: readonly number[]): void {
    if (this.rangeClass !== entity.serverClass) this.findRange(entity.serverClass);
    const last = this.rangeLast;
    for (let i = changed.length - 1; i >= 0; i--) {
      const index = changed[i]!;
      if (index > last) continue;
      if (index >= this.rangeFirst) this.onCountersChanged(entity, tick, changed);
      return;
    }
  }

  private findRange(serverClass: ServerClass): void {
    const indices = [...this.itemsOf(serverClass).keys()];
    this.rangeClass = serverClass;
    // Without counters: an empty range, which no index reaches.
    this.rangeFirst = indices.length > 0 ? Math.min(...indices) : 0;
    this.rangeLast = indices.length > 0 ? Math.max(...indices) : -1;
  }

  private onCountersChanged(entity: Entity, tick: number, changed: readonly number[]): void {
    const items = this.itemsOf(entity.serverClass);
    const touched = changed.filter((index) => items.has(index));
    if (touched.length === 0) return;
    if (!this.seen.has(entity.id)) {
      this.onCreate(entity, tick);
      return;
    }
    this.compare(entity, tick, touched);
  }

  /** A round started in the current tick, so its counts are not purchases. */
  onRoundStart(): void {
    this.roundStarted = true;
  }

  /** The tick is over: report its purchases. */
  flush(emit: (event: ItemPurchasedEvent) => void): void {
    const { roundStarted } = this;
    this.roundStarted = false;
    if (this.pending.length === 0) return;
    const pending = this.pending;
    this.pending = [];
    if (roundStarted) return;
    for (const { tick, player, itemDefIndex: base } of pending) {
      const itemDefIndex = resolveVariant(base, player);
      emit(Object.freeze({ tick, player, item: purchasedItemName(itemDefIndex), itemDefIndex }));
    }
  }

  private compare(entity: Entity, tick: number, indices: Iterable<number>): void {
    const player = this.playerOf(entity);
    const items = this.itemsOf(entity.serverClass);
    const { counts } = this.seen.get(entity.id)!;
    for (const index of indices) {
      const value = entity.prop(index);
      const now = typeof value === "number" ? value : 0;
      const before = counts.get(index) ?? 0;
      counts.set(index, now);
      for (let n = before; n < now; n++) {
        this.pending.push({ tick, player, itemDefIndex: items.get(index)! });
      }
    }
  }

  private itemsOf(serverClass: ServerClass): ReadonlyMap<number, number> {
    let items = this.itemByPropIndex.get(serverClass);
    if (items === undefined) {
      items = new Map(
        propsOfTable(serverClass, PURCHASES_TABLE).map(([name, index]) => [index, Number(name)]),
      );
      this.itemByPropIndex.set(serverClass, items);
    }
    return items;
  }
}

/** Equipment as `item_purchase` names it. */
const EQUIPMENT_EVENT_NAMES: Readonly<Record<string, number>> = {
  item_kevlar: 50,
  item_assaultsuit: 51,
  item_heavyassaultsuit: 52,
  item_defuser: 55,
};

/** Purchase from an `item_purchase` game event, for demos without counters. */
export function purchaseFromEvent(
  eventName: string,
  player: Player,
  tick: number,
): ItemPurchasedEvent {
  const equipment = EQUIPMENT_EVENT_NAMES[eventName];
  const item =
    equipment !== undefined ? purchasedItemName(equipment) : eventName.replace(/^weapon_/, "");
  const itemDefIndex = equipment ?? itemDefIndexForWeaponName(item) ?? 0;
  return Object.freeze({ tick, player, item, itemDefIndex });
}

/** Which weapon of the loadout slot the buyer actually got. */
function resolveVariant(base: number, player: Player): number {
  const variants = VARIANTS[base];
  if (variants === undefined) return base;
  const held = player.weapons.map((weapon) => weapon.itemDefIndex);
  if (held.includes(base)) return base;
  return variants.find((variant) => held.includes(variant)) ?? base;
}

function purchasedItemName(itemDefIndex: number): string {
  return (
    EQUIPMENT[itemDefIndex] ?? weaponNameForItemDefIndex(itemDefIndex) ?? `item_${itemDefIndex}`
  );
}
