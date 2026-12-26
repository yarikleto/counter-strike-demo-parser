/**
 * Player — typed live overlay over a CCSPlayer entity.
 *
 * Per ADR-004 this class is a *live view*, not a snapshot. Every getter
 * re-reads the latest property value from the underlying `Entity`; flat-prop
 * indices are resolved exactly once at construction and cached as plain
 * numbers so reads are typed-array dereferences, not name lookups. Missing
 * props at construction throw — the schema invariants are loud, not silent
 * (ADR-004). Stale references (held past slot reuse) propagate
 * `StaleEntityError` from the underlying `Entity.assertFresh`.
 *
 * Position handling follows the actual CSGO send-table layout, which differs
 * from the simpler `m_vecOrigin[0..2]` shape one might expect: CCSPlayer
 * carries the player origin as a pair of overlapping projections, one for
 * the local (POV) player and one for everyone else. On the wire the bare
 * `varName` is the same for both pairs (`m_vecOrigin` / `m_vecOrigin[2]`),
 * so the two are disambiguated by `sourceTableName`:
 *
 *   - DT_CSLocalPlayerExclusive    `m_vecOrigin`    (VectorXY) — XY POV
 *   - DT_CSLocalPlayerExclusive    `m_vecOrigin[2]` (Float)    — Z  POV
 *   - DT_CSNonLocalPlayerExclusive `m_vecOrigin`    (VectorXY) — XY others
 *   - DT_CSNonLocalPlayerExclusive `m_vecOrigin[2]` (Float)    — Z  others
 *
 * In a demo recorded by a player, the pair for the local player is only sent
 * about the recorder, and the other pair only about everyone else. GOTV demos
 * have the first pair for everyone; they lack updates of the other one for
 * the GOTV client itself. `position` reads the pair that is kept up to date.
 *
 * View angles use Source's `[0] = pitch (X), [1] = yaw (Y)` convention.
 */
import type { Entity } from "../entities/Entity.js";
import type { UserInfo, UserInfoIndex } from "./userInfoIndex.js";
import type { Weapon } from "./Weapon.js";
import type { PlayerResource } from "./PlayerResource.js";
import { LifeState } from "./LifeState.js";
import { decodeCrosshairCode } from "../utils/Crosshair.js";
import type { CrosshairInfo } from "../utils/Crosshair.js";
import { propIndex } from "../entities/propIndex.js";
import { SteamId } from "../utils/SteamId.js";

/** A 3D position. Frozen on read so consumers can't mutate the overlay. */
export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * A camera/view orientation in degrees. Pitch is rotation about the X axis
 * (look up/down), yaw about the Y axis (look left/right). Roll is omitted
 * because CSGO does not network it on player entities.
 */
export interface ViewAngle {
  readonly yaw: number;
  readonly pitch: number;
}

/**
 * A point-in-time, frozen capture of the values a `Player` exposes. Returned
 * by `Player.snapshot()` for consumers who need to defer processing past
 * the next tick (ADR-004 escape hatch).
 */
export interface PlayerSnapshot {
  readonly slot: number;
  readonly team: number;
  readonly health: number;
  readonly money: number;
  readonly position: Vector3;
  readonly viewAngle: ViewAngle;
  readonly isAlive: boolean;
  /**
   * Raw active-weapon entity handle (Source 21- or 32-bit form). Resolution
   * to a concrete `Weapon` is the caller's job — Player intentionally has
   * no cross-reference to the weapon overlay.
   */
  readonly activeWeaponHandle: number;
  /**
   * Display name as the player advertised it via userinfo at snapshot time.
   * `undefined` when the userinfo index hasn't caught up to this slot yet
   * (rare — only when the snapshot is taken in the same tick the player's
   * entity was created, before the userinfo string-table update fires).
   */
  readonly name: string | undefined;
  /**
   * Steam ID at snapshot time, or `undefined` when userinfo isn't available.
   * Project to your preferred form via `.toSteam2()`, `.toSteam3()`, or
   * `.toSteam64()`. Bots carry `xuid: "0"` on the wire and resolve to a
   * SteamId with `accountId === 0`.
   */
  readonly steamId: SteamId | undefined;
}

export interface PlayerContext {
  readonly players: readonly Player[];
  readonly playerResource: PlayerResource | undefined;
  readonly conVars: ReadonlyMap<string, string>;
  readonly recordingPlayerSlot: number | undefined;
}

export interface PlayerRoundStats {
  readonly kills: number;
  readonly deaths: number;
  readonly assists: number;
  readonly headShotKills: number;
  readonly damage: number;
  readonly equipmentValue: number;
  readonly moneySaved: number;
  readonly killReward: number;
  /** Seconds the player was alive. */
  readonly liveTime: number;
  readonly objective: number;
}

/**
 * Look up a flat-prop index by varName, optionally restricted to a specific
 * `sourceTableName` for disambiguation. Several CCSPlayer props are emitted
 * twice — once under `DT_CSLocalPlayerExclusive` and once under
 * `DT_CSNonLocalPlayerExclusive` — so a bare-varName lookup would silently
 * pick the first match. Threading `sourceTable` through forces the caller
 * to be explicit about which copy they want. Throws on miss — overlay
 * construction is the right time to assert the schema is what we expect.
 */
function findIdx(entity: Entity, name: string, sourceTable?: string): number {
  const props = entity.serverClass.flattenedProps;
  for (let i = 0; i < props.length; i++) {
    const p = props[i]!;
    if (
      p.prop.varName === name &&
      (sourceTable === undefined || p.sourceTableName === sourceTable)
    ) {
      return i;
    }
  }
  const where = sourceTable ? ` (sourceTable: ${sourceTable})` : "";
  throw new Error(
    `Player overlay: prop "${name}"${where} not in ${entity.serverClass.className} schema`,
  );
}

/**
 * Two-table fallback variant for the non-local/local origin split. The
 * non-local pair is the GOTV/general path; if the SendTable lacks it (rare
 * POV-only edge case) we fall back to the local pair. Throws if neither
 * table carries the prop, which would be a real schema break.
 */
function findIdxFallback(entity: Entity, name: string, primary: string, fallback: string): number {
  try {
    return findIdx(entity, name, primary);
  } catch {
    return findIdx(entity, name, fallback);
  }
}

/** Like {@link findIdx} but returns -1 instead of throwing on a miss. */
function findIdxOptional(entity: Entity, name: string): number {
  const props = entity.serverClass.flattenedProps;
  for (let i = 0; i < props.length; i++) {
    if (props[i]!.prop.varName === name) return i;
  }
  return -1;
}

/**
 * Coerce a `PropertyValue | undefined` read into a number, defaulting to 0
 * for never-written props. The CCSPlayer props this overlay reads are all
 * Int or Float at the wire level, so the runtime value is always a number
 * once written; the `typeof` guard is defence in depth, not a real branch.
 */
function readNumOr0(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

/** Elements of `m_hMyWeapons`. */
const MAX_WEAPONS = 64;
const WEAPON_SLOT_NAMES = Array.from({ length: MAX_WEAPONS }, (_, i) => String(i).padStart(3, "0"));

/** `FL_ONGROUND` of `m_fFlags`. */
const ON_GROUND = 1;

export class Player {
  readonly slot: number;
  /** The underlying entity, for props without a getter: `player.entity.get(table, name)`. */
  readonly entity: Entity;
  private readonly userInfoIndex: UserInfoIndex | undefined;
  private readonly weaponByHandle: ((handle: number) => Weapon | undefined) | undefined;

  // Cached flat-prop indices, resolved once in the constructor.
  private readonly teamIdx: number;
  private readonly healthIdx: number;
  private readonly moneyIdx: number;
  private readonly originXyIdx: number;
  private readonly originZIdx: number;
  private readonly localOriginXyIdx: number;
  private readonly localOriginZIdx: number;
  private readonly pitchIdx: number;
  private readonly yawIdx: number;
  private readonly lifeStateIdx: number;
  private readonly activeWeaponIdx: number;
  // Optional props (-1 when absent from the schema).
  private readonly armorIdx: number;
  private readonly helmetIdx: number;
  private readonly defuserIdx: number;

  /**
   * Build an overlay over an existing CCSPlayer `Entity`. Throws if any of
   * the required props are absent from the entity's ServerClass — this is
   * the loud-failure mechanism for schema drift.
   *
   * The optional `userInfoIndex` powers the `name` and `steamId` getters.
   * It's accepted by reference, not copied, so the overlay observes the
   * latest userinfo state on every read (handles in-game renames and
   * mid-parse joins). When omitted, `name` and `steamId` always read
   * `undefined` — useful for unit tests that don't need the userinfo
   * resolution path.
   */
  constructor(
    slot: number,
    entity: Entity,
    userInfoIndex?: UserInfoIndex,
    weaponByHandle?: (handle: number) => Weapon | undefined,
    private readonly context?: PlayerContext,
  ) {
    this.slot = slot;
    this.entity = entity;
    this.userInfoIndex = userInfoIndex;
    this.weaponByHandle = weaponByHandle;

    this.teamIdx = findIdx(entity, "m_iTeamNum");
    this.healthIdx = findIdx(entity, "m_iHealth");
    this.moneyIdx = findIdx(entity, "m_iAccount");
    // Origin: prefer the non-local pair (GOTV / non-POV path), fall back
    // to the local pair when the entity only has the POV copy.
    this.originXyIdx = findIdxFallback(
      entity,
      "m_vecOrigin",
      "DT_CSNonLocalPlayerExclusive",
      "DT_CSLocalPlayerExclusive",
    );
    this.originZIdx = findIdxFallback(
      entity,
      "m_vecOrigin[2]",
      "DT_CSNonLocalPlayerExclusive",
      "DT_CSLocalPlayerExclusive",
    );
    const { serverClass } = entity;
    this.localOriginXyIdx = propIndex(serverClass, "DT_CSLocalPlayerExclusive", "m_vecOrigin");
    this.localOriginZIdx = propIndex(serverClass, "DT_CSLocalPlayerExclusive", "m_vecOrigin[2]");
    this.pitchIdx = findIdx(entity, "m_angEyeAngles[0]");
    this.yawIdx = findIdx(entity, "m_angEyeAngles[1]");
    this.lifeStateIdx = findIdx(entity, "m_lifeState");
    this.activeWeaponIdx = findIdx(entity, "m_hActiveWeapon");
    this.armorIdx = findIdxOptional(entity, "m_ArmorValue");
    this.helmetIdx = findIdxOptional(entity, "m_bHasHelmet");
    this.defuserIdx = findIdxOptional(entity, "m_bHasDefuser");
  }

  private readNum(idx: number): number {
    return readNumOr0(this.entity.store.read(this.entity.storageSlot, idx));
  }

  /** Source's `m_iTeamNum` — `{0:Unassigned, 1:Spectator, 2:T, 3:CT}`. */
  get team(): number {
    return this.readNum(this.teamIdx);
  }

  /** Current health in HP. 0 when dead, can briefly read 0 before respawn. */
  get health(): number {
    return this.readNum(this.healthIdx);
  }

  /** Armor points (`m_ArmorValue`); 0 when the schema lacks the prop. */
  get armor(): number {
    return this.armorIdx < 0 ? 0 : this.readNum(this.armorIdx);
  }

  /** Whether the player wears a helmet (`m_bHasHelmet`). */
  get hasHelmet(): boolean {
    return this.helmetIdx >= 0 && this.readNum(this.helmetIdx) !== 0;
  }

  /** Whether the player carries a defuse kit (`m_bHasDefuser`). */
  get hasDefuser(): boolean {
    return this.defuserIdx >= 0 && this.readNum(this.defuserIdx) !== 0;
  }

  /** Current cash on hand (`m_iAccount`). */
  get money(): number {
    return this.readNum(this.moneyIdx);
  }

  /**
   * World-space player origin. The XY pair is read as a `VectorXY`-shaped
   * value (one prop) and Z as a separate scalar — that's how Source's
   * networking encodes player origin.
   *
   * The returned object is frozen — consumers can hold the reference past
   * the call but mutations throw.
   */
  get position(): Vector3 {
    const isLocal = this.usesLocalOrigin();
    const xy = this.entity.store.read(
      this.entity.storageSlot,
      isLocal ? this.localOriginXyIdx : this.originXyIdx,
    );
    const z = this.readNum(isLocal ? this.localOriginZIdx : this.originZIdx);
    const x = xy !== undefined && typeof xy === "object" && "x" in xy ? (xy as { x: number }).x : 0;
    const y = xy !== undefined && typeof xy === "object" && "y" in xy ? (xy as { y: number }).y : 0;
    return Object.freeze({ x, y, z });
  }

  private usesLocalOrigin(): boolean {
    if (this.context === undefined || this.localOriginXyIdx < 0) return false;
    const recorder = this.context.recordingPlayerSlot;
    if (recorder !== undefined) return recorder === this.slot;
    return this.entity.store.isWritten(this.entity.storageSlot, this.localOriginXyIdx);
  }

  /** Eye orientation in degrees. Frozen so consumers can't mutate. */
  get viewAngle(): ViewAngle {
    return Object.freeze({
      yaw: this.readNum(this.yawIdx),
      pitch: this.readNum(this.pitchIdx),
    });
  }

  /**
   * True when `m_lifeState === 0` (LIFE_ALIVE). Source uses `1=DYING` and
   * `2=DEAD` for the other animation states; we treat both as "not alive."
   */
  get isAlive(): boolean {
    return this.lifeState === LifeState.Alive;
  }

  get lifeState(): LifeState {
    return this.readNum(this.lifeStateIdx);
  }

  get isRecordingDemo(): boolean {
    return this.context !== undefined && this.context.recordingPlayerSlot === this.slot;
  }

  /**
   * Raw `m_hActiveWeapon` handle. Resolution to a `Weapon` overlay is the
   * caller's responsibility — Player has no cross-reference into the
   * weapon overlay class by design (ADR-004 + sprint scoping).
   */
  get activeWeaponHandle(): number {
    return this.readNum(this.activeWeaponIdx);
  }

  /** The weapon in the player's hands, or `undefined` when there is none. */
  get activeWeapon(): Weapon | undefined {
    return this.weaponByHandle?.(this.activeWeaponHandle);
  }

  /** Every weapon, grenade and knife the player carries. */
  get weapons(): Weapon[] {
    const out: Weapon[] = [];
    if (this.weaponByHandle === undefined) return out;
    for (let i = 0; i < MAX_WEAPONS; i++) {
      const handle = this.read("m_hMyWeapons", WEAPON_SLOT_NAMES[i]!);
      if (typeof handle !== "number") continue;
      const weapon = this.weaponByHandle(handle);
      if (weapon !== undefined) out.push(weapon);
    }
    return out;
  }

  /**
   * Velocity in units per second. The server networks it for every player in
   * GOTV demos; in POV demos only for the recording player (`undefined` for
   * the others).
   */
  get velocity(): Vector3 | undefined {
    const recorder = this.context?.recordingPlayerSlot;
    // The others' values, if any, are left over from an entity baseline.
    if (recorder !== undefined && recorder !== this.slot) return undefined;
    const x = this.readNumber("DT_LocalPlayerExclusive", "m_vecVelocity[0]");
    const y = this.readNumber("DT_LocalPlayerExclusive", "m_vecVelocity[1]");
    const z = this.readNumber("DT_LocalPlayerExclusive", "m_vecVelocity[2]");
    if (x === undefined && y === undefined && z === undefined) return undefined;
    return Object.freeze({ x: x ?? 0, y: y ?? 0, z: z ?? 0 });
  }

  get speed(): number | undefined {
    const { velocity } = this;
    return velocity && Math.hypot(velocity.x, velocity.y, velocity.z);
  }

  /** Map callout the player is at, e.g. `"BombsiteA"`; `""` when unnamed. */
  get placeName(): string | undefined {
    const value = this.read("DT_BasePlayer", "m_szLastPlaceName");
    return typeof value === "string" ? value : undefined;
  }

  /** Source's `m_fFlags` bits; bit 0 is "on the ground". */
  get flags(): number | undefined {
    return this.readNumber("DT_BasePlayer", "m_fFlags");
  }

  /** Whether the player stands on something rather than being in the air. */
  get isOnGround(): boolean {
    return ((this.flags ?? 0) & ON_GROUND) !== 0;
  }

  /** Eye height above {@link position}: 64 standing, 46 crouched, between while ducking. */
  get viewOffsetZ(): number | undefined {
    return this.readNumber("DT_LocalPlayerExclusive", "m_vecViewOffset[2]");
  }

  /** Whether the player is moving into or out of a crouch. */
  get isDucking(): boolean {
    return this.readFlag("DT_Local", "m_bDucking");
  }

  get isDucked(): boolean {
    return this.readFlag("DT_Local", "m_bDucked");
  }

  get isWalking(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bIsWalking");
  }

  /** How far the player is crouched, 0 (standing) to 1 (fully crouched). */
  get duckAmount(): number | undefined {
    return this.readNumber("DT_BasePlayer", "m_flDuckAmount");
  }

  /** Whether the player looks through a scope. */
  get isScoped(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bIsScoped");
  }

  /** Whether an enemy currently sees the player (they show on the radar). */
  get isSpotted(): boolean {
    return this.readFlag("DT_BaseEntity", "m_bSpotted");
  }

  isSpottedBy(other: Player): boolean {
    const bit = other.slot - 1;
    const mask = this.readNumber("m_bSpottedByMask", bit < 32 ? "000" : "001") ?? 0;
    return (mask & (1 << (bit & 31))) !== 0;
  }

  get spotters(): Player[] {
    return this.others().filter((other) => this.isSpottedBy(other));
  }

  get spottedPlayers(): Player[] {
    return this.others().filter((other) => other.isSpottedBy(this));
  }

  private others(): Player[] {
    return (this.context?.players ?? []).filter((p) => p.slot !== this.slot && p.isAlive);
  }

  isFriendly(other: Player): boolean {
    const freeForAll = Number(this.context?.conVars.get("mp_teammates_are_enemies") ?? 0) !== 0;
    return this.slot === other.slot || (this.team === other.team && !freeForAll);
  }

  get isInBombZone(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bInBombZone");
  }

  get isInBuyZone(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bInBuyZone");
  }

  get isControllingBot(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bIsControllingBot");
  }

  /** Whether the player is defusing the bomb. */
  get isDefusing(): boolean {
    return this.readFlag("DT_CSPlayer", "m_bIsDefusing");
  }

  /** Length in seconds of the last flashbang blindness; 0 once it is over. */
  get flashDuration(): number {
    return this.readNumber("DT_CSPlayer", "m_flFlashDuration") ?? 0;
  }

  /** Total price of what the player carries now. */
  get equipmentValue(): number {
    return this.readNumber("DT_CSPlayer", "m_unCurrentEquipmentValue") ?? 0;
  }

  get roundStartEquipmentValue(): number {
    return this.readNumber("DT_CSPlayer", "m_unRoundStartEquipmentValue") ?? 0;
  }

  get freezeTimeEndEquipmentValue(): number {
    return this.readNumber("DT_CSPlayer", "m_unFreezetimeEndEquipmentValue") ?? 0;
  }

  /** Statistics of every round of the match; zeros for rounds not played yet. */
  get matchStats(): PlayerRoundStats[] {
    const column = (stat: string): number[] =>
      this.entity.getArray(`m_iMatchStats_${stat}`).map(readNumOr0);
    const kills = column("Kills");
    const deaths = column("Deaths");
    const assists = column("Assists");
    const headShotKills = column("HeadShotKills");
    const damage = column("Damage");
    const equipmentValue = column("EquipmentValue");
    const moneySaved = column("MoneySaved");
    const killReward = column("KillReward");
    const liveTime = column("LiveTime");
    const objective = column("Objective");
    return kills.map((value, round) => ({
      kills: value,
      deaths: deaths[round] ?? 0,
      assists: assists[round] ?? 0,
      headShotKills: headShotKills[round] ?? 0,
      damage: damage[round] ?? 0,
      equipmentValue: equipmentValue[round] ?? 0,
      moneySaved: moneySaved[round] ?? 0,
      killReward: killReward[round] ?? 0,
      liveTime: liveTime[round] ?? 0,
      objective: objective[round] ?? 0,
    }));
  }

  get kills(): number {
    return this.resourceNumber("m_iKills");
  }

  get deaths(): number {
    return this.resourceNumber("m_iDeaths");
  }

  get assists(): number {
    return this.resourceNumber("m_iAssists");
  }

  get score(): number {
    return this.resourceNumber("m_iScore");
  }

  get mvps(): number {
    return this.resourceNumber("m_iMVPs");
  }

  get ping(): number {
    return this.resourceNumber("m_iPing");
  }

  get cashSpentThisRound(): number {
    return this.resourceNumber("m_iCashSpentThisRound");
  }

  get totalCashSpent(): number {
    return this.resourceNumber("m_iTotalCashSpent");
  }

  get clanTag(): string {
    const tag = this.context?.playerResource?.get("m_szClan", this.slot);
    return typeof tag === "string" ? tag : "";
  }

  get hasC4(): boolean {
    return this.context?.playerResource?.bombCarrierSlot === this.slot;
  }

  get crosshairCode(): string | undefined {
    const code = this.context?.playerResource?.get("m_szCrosshairCodes", this.slot);
    return typeof code === "string" && code !== "" ? code : undefined;
  }

  get crosshairInfo(): CrosshairInfo | undefined {
    const { crosshairCode } = this;
    if (crosshairCode === undefined) return undefined;
    try {
      return decodeCrosshairCode(crosshairCode);
    } catch {
      // The client sends the code; nothing makes it send a valid one.
      return undefined;
    }
  }

  private resourceNumber(table: string): number {
    return readNumOr0(this.context?.playerResource?.get(table, this.slot));
  }

  /** The `userid` game events use for this player, or `undefined` once they left. */
  get userId(): number | undefined {
    return this.userInfoIndex?.userIdForEntitySlot(this.slot - 1);
  }

  /** The player's `userinfo` entry, or `undefined` before it arrives and once they left. */
  get userInfo(): UserInfo | undefined {
    const { userId } = this;
    return userId === undefined ? undefined : this.userInfoIndex?.infoForUserId(userId);
  }

  /** Whether the player is a bot. */
  get isBot(): boolean {
    return this.userInfo?.isFakePlayer === true;
  }

  get isHltv(): boolean {
    return this.userInfo?.isHltv === true;
  }

  private read(table: string, name: string): unknown {
    const idx = propIndex(this.entity.serverClass, table, name);
    return idx < 0 ? undefined : this.entity.store.read(this.entity.storageSlot, idx);
  }

  private readNumber(table: string, name: string): number | undefined {
    const value = this.read(table, name);
    return typeof value === "number" ? value : undefined;
  }

  private readFlag(table: string, name: string): boolean {
    return (this.readNumber(table, name) ?? 0) !== 0;
  }

  /**
   * Display name as the player advertised it via userinfo. Returns
   * `undefined` when the userinfo index hasn't caught up yet (rare —
   * happens only if a Player is read in the same tick the entity was
   * created, before the userinfo string-table update for that slot).
   *
   * Live read — observes the latest userinfo state. Two reads in different
   * ticks may return different values (e.g. a player rename via console).
   *
   * Resolution path: `entitySlot = slot - 1` per CSGO convention →
   * `userIdForEntitySlot` → `infoForUserId.name`. Nothing cached: the
   * underlying `UserInfoIndex` already memoises per-slot decode and the
   * map lookups are O(1).
   */
  get name(): string | undefined {
    if (this.userInfoIndex === undefined) return undefined;
    const userId = this.userInfoIndex.userIdForEntitySlot(this.slot - 1);
    if (userId === undefined) return undefined;
    return this.userInfoIndex.infoForUserId(userId)?.name;
  }

  /**
   * Steam ID as a `SteamId` instance, or `undefined` when userinfo isn't
   * available yet for this slot. Use `steamId.toSteam2()`, `.toSteam3()`,
   * or `.toSteam64()` to project to the form your tooling expects.
   *
   * Bot players carry `xuid: "0"` from the engine and resolve to a
   * `SteamId` with `accountId === 0`. Live read — same liveness story as
   * `name`: a fresh `SteamId` is constructed on every call against the
   * current userinfo state.
   */
  get steamId(): SteamId | undefined {
    if (this.userInfoIndex === undefined) return undefined;
    const userId = this.userInfoIndex.userIdForEntitySlot(this.slot - 1);
    if (userId === undefined) return undefined;
    const info = this.userInfoIndex.infoForUserId(userId);
    if (info === undefined) return undefined;
    // Bots have xuid="0" — they don't have a real Steam account. Return
    // undefined rather than letting SteamId.fromSteam64 throw on the invalid
    // base. Defensive try/catch covers any other unparseable xuid we might
    // see in practice.
    if (info.xuid === undefined || info.xuid === "0") return undefined;
    try {
      return SteamId.fromSteam64(info.xuid);
    } catch {
      return undefined;
    }
  }

  /**
   * Capture the current values into a frozen plain object. Use this when
   * deferring processing past the next tick — the live overlay's getters
   * would otherwise re-read updated state on the deferred read.
   */
  snapshot(): PlayerSnapshot {
    return Object.freeze({
      slot: this.slot,
      team: this.team,
      health: this.health,
      money: this.money,
      position: this.position,
      viewAngle: this.viewAngle,
      isAlive: this.isAlive,
      activeWeaponHandle: this.activeWeaponHandle,
      name: this.name,
      steamId: this.steamId,
    });
  }
}
