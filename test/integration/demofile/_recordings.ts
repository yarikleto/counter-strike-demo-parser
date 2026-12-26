import type { EventEmitter } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import {
  DemoFile,
  Player as TheirPlayer,
  Projectile as TheirProjectile,
  Weapon as TheirWeapon,
  extractPublicEncryptionKey as theirKey,
} from "demofile";
import {
  DemoParser,
  GrenadeTrajectoryTracker,
  Entity,
  extractPublicEncryptionKey,
  UserCommandButtons,
  netMessageName,
} from "../../../src/node.js";
import {
  baseEntity,
  gameRules,
  networkable,
  player,
  projectile,
  team,
  weapon,
} from "./_members.js";
import type { Read } from "./_members.js";

type Values = Record<string, unknown>;

export interface Trajectory {
  readonly tick: number | undefined;
  readonly projectile: number;
  readonly type: string;
  readonly thrower: number | undefined;
  readonly points: readonly { x: number; y: number; z: number }[];
}

export interface Recording {
  readonly header: unknown;
  tickRate: number | undefined;
  recorder: number | undefined;
  end: { error: boolean; incomplete: boolean } | undefined;
  readonly log: Record<string, string[]>;
  /** Object state at some ticks: `"<tick> <class> <entity id>"` -> member -> value. */
  readonly samples: Map<string, Values>;
  readonly props: Map<string, Values>;
  readonly conVars: ReadonlyMap<string, string>;
  readonly trajectories: readonly Trajectory[];
}

interface GameEvent {
  readonly name: string;
  readonly event: Values;
}

export function normalize(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value === "boolean") return Number(value);
  if (typeof value === "bigint") return value.toString();
  if (typeof value !== "object") return value;
  if (value instanceof Entity) return value.id;
  if (value instanceof Uint8Array) return `bytes:${Buffer.from(value).toString("base64")}`;
  if (Array.isArray(value)) return value.map(normalize);
  const object = value as Values;
  if ("low" in object && "high" in object && "unsigned" in object) return String(value);
  // demofile's EntityHandle, then its entities.
  if ("isValid" in object) return Number(object.value);
  if ("serialNum" in object && "index" in object) return object.index;
  if ("dtName" in object) return object.className ?? object.name;
  const entries = Object.entries(object)
    .map(([key, v]) => [key, normalize(v)] as const)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.fromEntries(entries);
}

const line = (...parts: unknown[]): string =>
  parts.map((p) => JSON.stringify(normalize(p))).join(" ");

function isSampled(tick: number, playbackTicks: number): boolean {
  const step = Math.max(1, Math.floor((playbackTicks || 100_000) / 20));
  return tick > 0 && tick % step === 0;
}

const NET_MESSAGE_NAMES = Array.from({ length: 256 }, (_, id) => netMessageName(id)).filter(
  (name) => name !== undefined,
);

/** Players change a million times per demo; look at some of the ticks. */
const logsChanges = (tick: number): boolean => tick % 16 === 0;

const MESSAGE_SAMPLE = 200;

class Log {
  readonly entries: Record<string, string[]> = {};
  add(kind: string, ...parts: unknown[]): void {
    (this.entries[kind] ??= []).push(line(...parts));
  }
  message(name: string, tick: number, message: unknown): void {
    const count = (this.counts[name] = (this.counts[name] ?? 0) + 1);
    if (count <= MESSAGE_SAMPLE) this.add(`message ${name}`, tick, message);
  }
  readonly counts: Record<string, number> = {};
  readonly trajectories: Trajectory[] = [];
}

const REFERENCES = [
  ["player", "player"],
  ["attacker", "attackerEntity"],
  ["assister", "assisterEntity"],
  ["bot", "bot"],
  ["originalOwner", "originalOwner"],
] as const;

export async function recordTheirs(path: string, isPov: boolean): Promise<Recording> {
  const demo = new DemoFile();
  const log = new Log();
  const samples = new Map<string, Values>();
  const props = new Map<string, Values>();
  if (existsSync(`${path}.info`)) {
    demo.setEncryptionKey(theirKey(readFileSync(`${path}.info`)));
  }

  const { entities } = demo;
  entities.on("datatablesready", () => {
    for (const [classId, serverClass] of entities.serverClasses.entries()) {
      log.add(
        "class",
        classId,
        serverClass.name,
        serverClass.dtName,
        serverClass.flattenedProps.length,
      );
    }
  });
  entities.on("create", ({ entity: e }) =>
    log.add("create", demo.currentTick, e.index, e.serialNum, e.classId),
  );
  entities.on("beforeremove", ({ entity: e }) =>
    log.add("delete", demo.currentTick, e.index, e.serialNum, e.classId),
  );
  entities.on("tempent", (e) => log.add("tempent", demo.currentTick, e.serverClass.name, e.delay));
  entities.on("change", ({ entity: e, changes }) => {
    if (!(e instanceof TheirPlayer)) return;
    for (const { tableName, varName, oldValue, newValue } of changes) {
      const was = line(oldValue);
      const is = line(newValue);
      if (tableName === "DT_CSPlayer" && was !== is && logsChanges(demo.currentTick)) {
        log.add("change", demo.currentTick, e.index, varName, was, is);
      }
    }
  });
  demo.stringTables.on("update", (e) => {
    if (e.table.name === "userinfo") log.add("string", demo.currentTick, e.entryIndex, e.entry);
    else
      log.add(
        "string",
        demo.currentTick,
        e.table.name,
        e.entryIndex,
        e.entry,
        (e.userData as Uint8Array | null)?.length,
      );
  });
  (demo.gameEvents as EventEmitter).on("event", ({ name, event }: GameEvent) => {
    const data: Values = {};
    const references: Values = {};
    for (const [key, value] of Object.entries(event)) {
      if (REFERENCES.some(([, theirs]) => theirs === key)) continue;
      if (["entity", "victim", "itemDefinition", "paintKit"].includes(key)) continue;
      data[key] = value;
    }
    for (const [ours, theirs] of REFERENCES) references[ours] = event[theirs];
    // items_gifted and tournament_reward: a player, though called entity.
    const isGift = "accountid" in event;
    if (isGift) references.player = event.entity;
    // Entity 0 is the world, which only stands for "none" here.
    if ((references.player as { index: number } | undefined)?.index === 0) delete references.player;
    references.entity = isGift ? undefined : (event.entity ?? event.victim);
    references.item = (event.itemDefinition as { className: string } | null | undefined)?.className;
    references.paintKit = (event.paintKit as { name: string } | null | undefined)?.name;
    log.add("event", demo.currentTick, name, data);
    log.add("references", demo.currentTick, name, references);
  });
  demo.userMessages.on("message", ({ name, msg }: { name: string; msg: unknown }) => {
    log.add("usermessage", demo.currentTick, name, msg);
  });
  demo.conVars.on("change", ({ name, value, oldValue }) =>
    log.add("convar", demo.currentTick, name, value, oldValue),
  );
  demo.on("usercmd", ({ randomSeed: _, ...command }) => {
    // randomSeed is always 0.
    log.add("usercmd", demo.currentTick, command);
  });
  demo.on("molotovDetonate", (e) =>
    log.add("molotov", demo.currentTick, e.projectile, e.projectile.position, e.thrower),
  );
  // demofile's trajectories abort the whole parse in demos recorded by a
  // player, where grenades go off out of sight.
  if (!isPov) {
    demo.on("grenadeTrajectory", ({ projectile: p, thrower, trajectory }) => {
      log.trajectories.push({
        tick: demo.currentTick,
        projectile: p.index,
        type: p.grenadeType,
        thrower: (thrower as TheirPlayer | null)?.index,
        points: trajectory.map(({ x, y, z }) => ({ x, y, z })),
      });
    });
  }
  demo.on("itemPurchase", (e) => {
    for (let i = 0; i < e.count; i++) log.add("purchase", demo.currentTick, e.player, e.weaponId);
  });
  demo.on("tickstart", (tick) => log.add("tickstart", tick));
  // It only decodes messages that someone listens to.
  for (const name of NET_MESSAGE_NAMES) (demo as EventEmitter).on(name, () => undefined);
  const emit = demo.emit.bind(demo) as (name: string, ...args: unknown[]) => boolean;
  (demo as { emit: unknown }).emit = (name: string, ...args: unknown[]) => {
    if (/^(net|svc)_/.test(name)) log.message(name, demo.currentTick, args[0]);
    return emit(name, ...args);
  };

  const read = (object: object, members: Record<string, unknown>): Values => {
    const values: Values = {};
    for (const member of Object.keys(members)) {
      try {
        values[member] = normalize((object as Values)[member]);
      } catch {
        // Props that were never sent make some getters throw.
        values[member] = undefined;
      }
    }
    return values;
  };
  demo.on("tickend", (tick) => {
    if (!isSampled(tick, demo.header.playbackTicks)) return;
    for (const [index, entity] of entities.entities) {
      const key = `${tick} ${entity.serverClass.name} ${index}`;
      samples.set(`entity ${key}`, read(entity, networkable));
      const flat: Values = {};
      for (const [table, values] of Object.entries(entity.props as Record<string, Values>)) {
        for (const [name, value] of Object.entries(values))
          flat[`${table}.${name}`] = normalize(value);
      }
      props.set(key, flat);
      if (entity instanceof TheirWeapon) samples.set(`weapon ${key}`, read(entity, weapon));
      if (entity instanceof TheirProjectile)
        samples.set(`projectile ${key}`, read(entity, projectile));
      if ("DT_BaseEntity" in (entity.props as object) && !(entity instanceof TheirPlayer)) {
        samples.set(`base ${key}`, read(entity, baseEntity));
      }
    }
    for (const p of entities.players) samples.set(`player ${tick} ${p.index}`, read(p, player));
    for (const t of entities.teams) samples.set(`team ${tick} ${t.index}`, read(t, team));
    samples.set(`rules ${tick}`, read(entities.gameRules, gameRules));
  });

  const end = await new Promise<{ error?: Error; incomplete: boolean }>((resolve) => {
    demo.on("end", resolve);
    demo.parse(readFileSync(path));
  });
  const { header } = demo;
  log.entries["message counts"] = countLines(log.counts);
  return {
    header: normalize({
      ...header,
      demoProtocol: header.protocol,
      protocol: undefined,
      magic: undefined,
    }),
    tickRate: demo.tickRate,
    recorder: demo.recordingClientSlot === null ? undefined : demo.recordingClientSlot + 1,
    end: { error: end.error !== undefined, incomplete: end.incomplete },
    log: log.entries,
    samples,
    props,
    conVars: demo.conVars.vars,
    trajectories: log.trajectories,
  };
}

export function recordOurs(path: string): Recording {
  const parser = DemoParser.fromFile(path);
  const log = new Log();
  const samples = new Map<string, Values>();
  const props = new Map<string, Values>();
  let end: Recording["end"];
  const tracker = new GrenadeTrajectoryTracker();
  tracker.attach(parser);
  if (existsSync(`${path}.info`)) {
    parser.setEncryptionKey(extractPublicEncryptionKey(readFileSync(`${path}.info`)));
  }

  parser.on("dataTablesReady", ({ serverClasses }) => {
    for (const c of serverClasses.all()) {
      log.add("class", c.classId, c.className, c.dtName, c.flattenedProps.length);
    }
  });
  const identity = (e: Entity): unknown[] => [
    parser.currentTick,
    e.id,
    e.serialNumber,
    e.serverClass.classId,
  ];
  parser.on("entityCreated", (e) => log.add("create", ...identity(e)));
  parser.on("entityDeleted", (e) => log.add("delete", ...identity(e)));
  parser.on("tempEntity", ({ tick, entity }) =>
    log.add("tempent", tick, entity.className, entity.delay),
  );
  parser.on("entityPropsChanged", ({ tick, entity, changes }) => {
    if (entity.serverClass.className !== "CCSPlayer") return;
    for (const { table, name, oldValue, newValue } of changes) {
      if (table === "DT_CSPlayer" && logsChanges(tick))
        log.add("change", tick, entity.id, name, line(oldValue), line(newValue));
    }
  });
  const logStrings = (
    table: string,
    changes: readonly { index: number; key: string; userData: Uint8Array | undefined }[],
  ): void => {
    for (const { index, key, userData } of changes) {
      if (table === "userinfo") log.add("string", parser.currentTick, index, key);
      else log.add("string", parser.currentTick, table, index, key, userData?.length);
    }
  };
  parser.on("stringTableSnapshot", ({ snapshot }) => {
    for (const { name, entries } of snapshot.tables) {
      logStrings(
        name,
        entries.map(({ key, data }, index) => ({
          index,
          key,
          userData: data.length > 0 ? data : undefined,
        })),
      );
    }
  });
  parser.on("stringTableUpdated", ({ name, changes }) => logStrings(name, changes));
  parser.on("stringTableCreated", ({ name, table }) => {
    logStrings(
      name,
      [...table.entries()].map(({ key, userData }, index) => ({ index, key, userData })),
    );
  });
  parser.on("gameEvent", (event) => {
    const { item, paintKit, ...references } = parser.resolveGameEvent(event);
    log.add("event", event.tick, event.name, event.data);
    log.add("references", event.tick, event.name, {
      ...Object.fromEntries(
        Object.entries(references).map(([key, v]) => [
          key,
          v !== undefined && "slot" in v ? v.slot : v,
        ]),
      ),
      item: item?.className,
      paintKit: paintKit?.name,
    });
  });
  parser.on("userMessage", ({ tick, name, message }) => {
    if (message !== undefined) log.add("usermessage", tick, name, message);
  });
  parser.on("conVarChanged", ({ tick, name, value, oldValue }) =>
    log.add("convar", tick, name, value, oldValue),
  );
  parser.on("userCommand", ({ tick, command }) => {
    if (command === undefined) return;
    const { buttons, weaponSubtype, ...rest } = command;
    log.add("usercmd", tick, {
      ...rest,
      weaponSubType: weaponSubtype,
      buttons: Object.entries(UserCommandButtons)
        .filter(([, bit]) => (buttons & bit) !== 0)
        .map(([name]) => name.toLowerCase()),
    });
  });
  parser.on("molotovDetonated", ({ tick, projectile: p, position, thrower }) =>
    log.add("molotov", tick, p, position, thrower?.entity),
  );
  parser.on("itemPurchased", ({ tick, player: p, itemDefIndex }) =>
    log.add("purchase", tick, p.entity, itemDefIndex),
  );
  parser.on("tickStart", (tick) => log.add("tickstart", tick));
  parser.on("netMessage", ({ tick, name, message }) => log.message(name, tick, message));

  const read = <T>(object: T, members: Record<string, Read<T>>): Values =>
    Object.fromEntries(
      Object.entries(members).map(([member, get]) => [member, normalize(get(object, parser))]),
    );
  parser.on("tickEnd", (tick) => {
    if (!isSampled(tick, parser.header?.playbackTicks ?? 0)) return;
    for (const [index, entity] of parser.entities.entries()) {
      const key = `${tick} ${entity.serverClass.className} ${index}`;
      samples.set(`entity ${key}`, read(entity, networkable));
      const flat: Values = {};
      for (const [propIndex, value] of entity.entries()) {
        const { prop, sourceTableName, sourceTableIndex } =
          entity.serverClass.flattenedProps[propIndex]!;
        const name = `${sourceTableName}.${prop.varName}`;
        // demofile mixes up the copies of a table that a class embeds twice.
        flat[(sourceTableIndex ?? 0) > 0 ? `${name}#` : name] = normalize(value);
      }
      props.set(key, flat);
      if (entity.hasTable("DT_BaseCSGrenadeProjectile"))
        samples.set(`projectile ${key}`, read(entity, projectile));
      if (entity.hasTable("DT_BaseEntity") && entity.serverClass.className !== "CCSPlayer")
        samples.set(`base ${key}`, read(entity, baseEntity));
    }
    for (const w of parser.weapons) {
      samples.set(`weapon ${tick} ${w.className} ${w.entity.id}`, read(w, weapon));
    }
    for (const p of parser.players) samples.set(`player ${tick} ${p.slot}`, read(p, player));
    for (const t of parser.teams) samples.set(`team ${tick} ${t.entity.id}`, read(t, team));
    if (parser.gameRules) samples.set(`rules ${tick}`, read(parser.gameRules, gameRules));
  });
  parser.on(
    "parseEnd",
    ({ error, incomplete }) => (end = { error: error !== undefined, incomplete }),
  );

  parser.parseAll();
  log.entries["message counts"] = countLines(log.counts);
  return {
    header: normalize({ ...parser.header, magic: undefined }),
    tickRate: parser.tickRate,
    recorder: parser.recordingPlayerSlot,
    end,
    log: log.entries,
    samples,
    props,
    conVars: parser.conVars,
    trajectories: tracker.snapshot().map((t) => ({
      tick: t.detonationTick,
      projectile: t.entityIndex,
      type: t.type === "he" ? "explosive" : t.type === "flash" ? "flashbang" : t.type,
      thrower: t.thrower?.slot,
      points: t.trajectory.map(({ x, y, z }) => ({ x, y, z })),
    })),
  };
}

function countLines(counts: Record<string, number>): string[] {
  return Object.entries(counts)
    .map(([name, count]) => `${name} ${count}`)
    .sort();
}
