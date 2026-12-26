import type { DemoParser, Entity, Player, Weapon } from "../../../src/node.js";
import { readEntityOrigin } from "../../../src/node.js";
import { TeamSide } from "../../../src/enums/index.js";
import type { GameRules } from "../../../src/state/GameRules.js";
import type { Team } from "../../../src/state/Team.js";

export type Read<T> = (object: T, parser: DemoParser) => unknown;

export const networkable: Record<string, Read<Entity>> = {
  index: (e) => e.id,
  classId: (e) => e.serverClass.classId,
  serialNum: (e) => e.serialNumber,
  handle: (e) => e.handle,
  serverClass: (e) => e.serverClass.className,
  isDormant: (e) => e.state === "dormant",
};

export const baseEntity: Record<string, Read<Entity>> = {
  position: (e) => readEntityOrigin(e),
  moveParent: (e, parser) => parser.entityMoveParent(e),
  owner: (e, parser) => parser.entityOwner(e),
  teamNumber: (e) => e.get("DT_BaseEntity", "m_iTeamNum"),
  team: (e, parser) => {
    const number = e.get("DT_BaseEntity", "m_iTeamNum");
    return number === 0 ? undefined : parser.teams.find((t) => t.team === number)?.entity;
  },
  modelName: (e, parser) => parser.entityModel(e),
};

export const player: Record<string, Read<Player>> = {
  clientSlot: (p) => p.slot - 1,
  health: (p) => p.health,
  eyeAngles: (p) => p.viewAngle,
  position: (p) => p.position,
  velocity: (p) => p.velocity,
  speed: (p) => p.speed,
  account: (p) => p.money,
  lifeState: (p) => p.lifeState,
  isAlive: (p) => p.isAlive,
  userInfo: (p) => {
    const info = p.userInfo;
    return (
      info && {
        name: info.name,
        userId: p.userId,
        guid: info.guid,
        friendsId: info.friendsId,
        friendsName: info.friendsName,
        fakePlayer: info.isFakePlayer,
        isHltv: info.isHltv,
        xuid: info.xuid,
      }
    );
  },
  userId: (p) => p.userId,
  steamId: (p) => p.userInfo?.guid,
  steam64Id: (p) => p.userInfo?.xuid,
  name: (p) => p.name,
  isFakePlayer: (p) => p.isBot,
  isHltv: (p) => p.isHltv,
  armor: (p) => p.armor,
  placeName: (p) => p.placeName,
  weapon: (p) => p.activeWeapon?.entity,
  weapons: (p) => p.weapons.map((w) => w.entity),
  isInBombZone: (p) => p.isInBombZone,
  isInBuyZone: (p) => p.isInBuyZone,
  isDefusing: (p) => p.isDefusing,
  hasDefuser: (p) => p.hasDefuser,
  hasHelmet: (p) => p.hasHelmet,
  isControllingBot: (p) => p.isControllingBot,
  kills: (p) => p.kills,
  assists: (p) => p.assists,
  deaths: (p) => p.deaths,
  cashSpendThisRound: (p) => p.cashSpentThisRound,
  cashSpendTotal: (p) => p.totalCashSpent,
  hasC4: (p) => p.hasC4,
  score: (p) => p.score,
  mvps: (p) => p.mvps,
  clanTag: (p) => p.clanTag,
  isSpotted: (p) => p.isSpotted,
  allSpotters: (p) => p.spotters.map((o) => o.entity),
  allSpotted: (p) => p.spottedPlayers.map((o) => o.entity),
  isScoped: (p) => p.isScoped,
  isWalking: (p) => p.isWalking,
  isDucking: (p) => p.isDucking,
  isDucked: (p) => p.isDucked,
  flashDuration: (p) => p.flashDuration,
  currentEquipmentValue: (p) => p.equipmentValue,
  roundStartEquipmentValue: (p) => p.roundStartEquipmentValue,
  freezeTimeEndEquipmentValue: (p) => p.freezeTimeEndEquipmentValue,
  matchStats: (p) => p.matchStats,
  crosshairInfo: (p) => p.crosshairInfo,
  isRecordingDemo: (p) => p.isRecordingDemo,
};

export const weapon: Record<string, Read<Weapon>> = {
  owner: (w) => w.owner?.entity,
  itemIndex: (w) => w.itemDefIndex,
  itemName: (w) => w.displayName,
  className: (w) => w.itemClassName,
  prevOwner: (w) => w.previousOwner?.entity,
  clipAmmo: (w) => w.clip1,
  reserveAmmo: (w) => w.reserveAmmo,
  ownerAmmo: (w) => w.ownerAmmo,
  quality: (w) => w.quality,
};

export const team: Record<string, Read<Team>> = {
  members: (t) => t.members.map((p) => p.entity),
  teamNumber: (t) => t.team,
  clanName: (t) => t.clanName,
  teamName: (t) => t.name,
  score: (t) => t.score,
  scoreFirstHalf: (t) => t.scoreFirstHalf,
  scoreSecondHalf: (t) => t.scoreSecondHalf,
  flagImage: (t) => t.flagImage,
  logoImage: (t) => t.logoImage,
};

export const gameRules: Record<string, Read<GameRules>> = {
  isWarmup: (g) => g.isWarmup,
  roundNumber: (g) => g.totalRoundsPlayed,
  roundsPlayed: (g) => g.totalRoundsPlayed,
  phase: (g) =>
    ({ 2: "first", 3: "second", 4: "halftime", 5: "postgame" })[g.gamePhase as 2 | 3 | 4 | 5],
};

export const projectile: Record<string, Read<Entity>> = {
  grenadeType: (e, parser) => {
    const type = parser.projectileType(e);
    return type === "he" ? "explosive" : type === "flash" ? "flashbang" : type;
  },
};

export const METHODS: Record<string, readonly string[]> = {
  Networkable: ["getProp", "getIndexedProps", "updateProp", "toJSON"],
  Player: ["resourceProp", "isSpottedBy", "hasSpotted", "isFriendly"],
};

export const PLAYING_TEAMS: readonly number[] = [TeamSide.T, TeamSide.CT];
