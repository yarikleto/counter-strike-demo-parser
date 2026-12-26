import type { Entity } from "../entities/Entity.js";
import type { EntityList } from "../entities/EntityList.js";
import type { DecodedGameEvent } from "../events/GameEventDecoder.js";
import { itemInfo, type ItemInfo } from "../enums/ItemInfo.js";
import { paintKit, type PaintKit } from "../enums/PaintKit.js";
import type { Player } from "./Player.js";

export interface GameEventReferences {
  readonly player: Player | undefined;
  readonly attacker: Player | undefined;
  readonly assister: Player | undefined;
  readonly bot: Player | undefined;
  readonly entity: Entity | undefined;
  readonly item: ItemInfo | undefined;
  readonly paintKit: PaintKit | undefined;
  readonly originalOwner: Player | undefined;
}

export interface GameEventLookup {
  readonly entities: EntityList;
  playerByUserId(userId: number): Player | undefined;
  playerByAccountId(accountId: number): Player | undefined;
  playerBySteamId64(steamId64: string): Player | undefined;
  playerBySlot(slot: number): Player | undefined;
}

const ENTITY_KEYS = ["entityid", "entindex", "otherid", "hostage"] as const;

export function resolveGameEvent(
  { data }: DecodedGameEvent,
  lookup: GameEventLookup,
): GameEventReferences {
  const number = (key: string): number | undefined => {
    const value = data[key];
    return typeof value === "number" ? value : undefined;
  };
  const user = (key: string): Player | undefined => {
    const userId = number(key);
    return userId === undefined ? undefined : lookup.playerByUserId(userId);
  };

  const accountId = number("accountid");
  const funfactPlayer = number("funfact_player");
  let player = user("userid");
  if (player === undefined && accountId !== undefined) player = lookup.playerByAccountId(accountId);
  if (player === undefined && funfactPlayer !== undefined) {
    player = lookup.playerBySlot(funfactPlayer);
  }

  const entityKey = ENTITY_KEYS.find((key) => number(key) !== undefined);
  // Entity 0 is the world, which events use for "none".
  const entityId = entityKey === undefined ? 0 : number(entityKey)!;

  // A weapon without an econ item id gets a made-up one, whose low 32 bits
  // are the paint kit and the item definition index.
  const fauxItemId = toBigInt(data.weapon_fauxitemid);
  const itemDefIndex = fauxItemId === undefined ? number("defindex") : Number(fauxItemId & 0xffffn);
  const originalOwner = data.weapon_originalowner_xuid;

  return {
    player,
    attacker: user("attacker"),
    assister: user("assister"),
    bot: user("botid"),
    entity: entityId > 0 ? lookup.entities.get(entityId) : undefined,
    item: itemDefIndex === undefined ? undefined : itemInfo(itemDefIndex),
    paintKit:
      fauxItemId === undefined ? undefined : paintKit(Number((fauxItemId >> 16n) & 0xffffn)),
    originalOwner:
      typeof originalOwner === "string" && originalOwner !== "" && originalOwner !== "0"
        ? lookup.playerBySteamId64(originalOwner)
        : undefined,
  };
}

function toBigInt(value: unknown): bigint | undefined {
  return typeof value === "string" && /^\d+$/.test(value) && value !== "0"
    ? BigInt(value)
    : undefined;
}
