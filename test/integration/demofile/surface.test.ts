import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as demofile from "demofile";
import { describe, expect, it } from "vitest";
import * as ours from "../../../src/node.js";
import type { ParserEventMap } from "../../../src/node.js";
import {
  METHODS,
  baseEntity,
  gameRules,
  networkable,
  player,
  projectile,
  team,
  weapon,
} from "./_members.js";

const require = createRequire(import.meta.url);
const DIST = dirname(require.resolve("demofile"));
const { DemoParser } = ours;

type ParserMember = keyof ours.DemoParser;
type EventName = keyof ParserEventMap;

const notNeeded = (reason: string): { reason: string } => ({ reason });

const EXPORTS: Record<string, unknown> = {
  DemoFile: DemoParser,
  Entities: ours.EntityList,
  Networkable: ours.Entity,
  BaseEntity: ours.Entity,
  Player: ours.Player,
  Weapon: ours.Weapon,
  Team: ours.Team,
  GameRules: ours.GameRules,
  Projectile: DemoParser.prototype.projectileType,
  StringTables: ours.StringTableManager,
  ConVars: "conVars" satisfies ParserMember,
  GameEvents: "gameEvent" satisfies EventName,
  GameEvent: ours.decodeGameEvent,
  UserMessages: ours.decodeUserMessage,
  annotateEvent: DemoParser.prototype.resolveGameEvent,
  parseHeader: ours.parseHeader,
  decodeShareCode: ours.decodeShareCode,
  decodeCrosshairCode: ours.decodeCrosshairCode,
  CrosshairStyle: ours.CrosshairStyle,
  parseBinaryKeyValues: ours.parseBinaryKeyValues,
  extractPublicEncryptionKey: ours.extractPublicEncryptionKey,
  BitStream: notNeeded("reads the raw bits of a message; everything is decoded already"),
  BitView: notNeeded("part of BitStream"),
};

const DEMO_FILE: Record<string, ParserMember | { reason: string }> = {
  tickRate: "tickRate",
  currentTime: "currentTime",
  players: "players",
  teams: "teams",
  gameRules: "gameRules",
  parseBroadcast: "parseBroadcast",
  parseStream: "parseStream",
  parse: "parseAll",
  cancel: "cancel",
  setEncryptionKey: "setEncryptionKey",
  currentTick: "currentTick",
  tickInterval: "tickInterval",
  header: "header",
  playerSlot: notNeeded("of the current frame; 0 outside split screen"),
  recordingClientSlot: "recordingPlayerSlot",
  entities: "entities",
  gameEvents: "gameEventDescriptors",
  stringTables: "stringTables",
  userMessages: "on",
  conVars: "conVars",
};

const ENTITIES: Record<string, ParserMember | keyof ours.EntityList | keyof ours.Entity> = {
  playerResource: "playerResource",
  gameRules: "gameRules",
  teams: "teams",
  players: "players",
  weapons: "weapons",
  dataTables: "sendTables",
  serverClasses: "serverClasses",
  entities: "entities",
  getByHandle: "entityByHandle",
  getByUserId: "playerByUserId",
  getByAccountId: "playerByAccountId",
  getBySteam64Id: "playerBySteamId64",
  getSingleton: "entries",
  findAllWithTable: "hasTable",
  findAllWithClass: "weapons",
  staticBaselines: "stringTables",
  transmitEntities: "state",
};
const ENTITIES_INTERNAL = [
  "listen",
  "handleDataTables",
  "markedForDeletion",
  "pendingBaselines",
  "serverClassBits",
  "tableClassMap",
  "isHandleSet", // isValidHandle
];

const EVENTS: Record<string, Record<string, EventName | { reason: string }>> = {
  "demo.d.ts": {
    start: "parseStart",
    end: "parseEnd",
    error: "parserError",
    warning: "parserError",
    progress: notNeeded("onProgress option of parseAsync, parseStream and parse"),
    tickstart: "tickStart",
    tickend: "tickEnd",
    usercmd: "userCommand",
    grenadeTrajectory: notNeeded("GrenadeTrajectoryTracker, with every tick of the flight"),
    molotovDetonate: "molotovDetonated",
    itemPurchase: "itemPurchased",
    newListener: notNeeded("of Node's EventEmitter"),
    removeListener: notNeeded("of Node's EventEmitter"),
  },
  "entities.d.ts": {
    datatablesready: "dataTablesReady",
    baselineupdate: "baselineUpdated",
    create: "entityCreated",
    postcreate: "entityCreated",
    beforeremove: "entityDeleted",
    remove: "entityDeleted",
    change: "entityPropsChanged",
    tempent: "tempEntity",
  },
  "stringtables.d.ts": {
    create: "stringTableCreated",
    postcreate: "stringTableCreated",
    update: "stringTableUpdated",
  },
  "convars.d.ts": { change: "conVarChanged" },
};

const declarations = (file: string): string => readFileSync(join(DIST, file), "utf8");

const publicMembers = (prototype: object): string[] =>
  Object.getOwnPropertyNames(prototype).filter((n) => n !== "constructor" && !n.startsWith("_"));

const publicFields = (file: string, className: string): string[] => {
  const body = new RegExp(`export declare class ${className}\\b[^{]*\\{([\\s\\S]*?)\\n\\}`).exec(
    declarations(file),
  )![1]!;
  return [...body.matchAll(/^ {4}(?:readonly )?([a-zA-Z]\w*)\??:/gm)].map((m) => m[1]!);
};

const sorted = (names: Iterable<string>): string[] => [...new Set(names)].sort();

describe("demofile's surface is covered", () => {
  it("exports", () => {
    expect(Object.keys(demofile).sort()).toEqual(sorted(Object.keys(EXPORTS)));
    for (const [name, counterpart] of Object.entries(EXPORTS)) {
      expect(counterpart, name).toBeDefined();
    }
  });

  it("DemoFile", () => {
    const members = [
      ...publicMembers(demofile.DemoFile.prototype),
      ...publicFields("demo.d.ts", "DemoFile"),
    ];
    expect(sorted(Object.keys(DEMO_FILE))).toEqual(sorted(members));
    const parser = new DemoParser();
    for (const [name, counterpart] of Object.entries(DEMO_FILE)) {
      if (typeof counterpart === "string") expect(counterpart in parser, name).toBe(true);
    }
  });

  it("Entities", () => {
    const members = [
      ...publicMembers(demofile.Entities.prototype),
      ...publicFields("entities.d.ts", "Entities"),
    ];
    expect(sorted([...Object.keys(ENTITIES), ...ENTITIES_INTERNAL])).toEqual(sorted(members));
  });

  it.each([
    ["Networkable", demofile.Networkable, networkable, "networkable.d.ts"],
    ["BaseEntity", demofile.BaseEntity, baseEntity, "baseentity.d.ts"],
    ["Player", demofile.Player, player, "player.d.ts"],
    ["Weapon", demofile.Weapon, weapon, "weapon.d.ts"],
    ["Team", demofile.Team, team, "team.d.ts"],
    ["GameRules", demofile.GameRules, gameRules, "gamerules.d.ts"],
    ["Projectile", demofile.Projectile, projectile, "projectile.d.ts"],
  ] as const)("%s", (name, theirs, members, file) => {
    const theirMembers = [
      ...publicMembers(theirs.prototype),
      ...publicFields(join("entities", file), name),
    ].filter((n) => !["deleting", "props"].includes(n)); // How it stores things.
    expect(sorted([...Object.keys(members), ...(METHODS[name] ?? [])])).toEqual(
      sorted(theirMembers),
    );
  });

  it("events", () => {
    const events = Object.fromEntries(
      readdirSync(DIST)
        .filter((f) => f.endsWith(".d.ts") && !/^(eventtypes|usermessagetypes)/.test(f))
        .map((file) => [
          file,
          sorted(
            [...declarations(file).matchAll(/ on\((?:event|message): "([^"]+)"/g)]
              .map((m) => m[1]!)
              .filter((event) => !/^(net|svc)_/.test(event)),
          ),
        ])
        .filter(([, names]) => names!.length > 0),
    );
    expect(
      Object.fromEntries(Object.entries(EVENTS).map(([f, e]) => [f, sorted(Object.keys(e))])),
    ).toEqual(events);
  });

  it("network messages, under the same names", () => {
    const names = [...declarations("demo.d.ts").matchAll(/on\(message: "([^"]+)"/g)];
    expect(names.length).toBeGreaterThan(35);
    const known = new Set(Array.from({ length: 256 }, (_, id) => ours.netMessageName(id)));
    for (const [, name] of names) expect(known, name).toContain(name);
  });

  it("user messages, under the same names", () => {
    const { userMessages } = require("demofile/dist/usermessagetypes") as {
      userMessages: Record<number, { name: string }>;
    };
    const theirs = Object.entries(userMessages);
    expect(theirs.length).toBeGreaterThan(70);
    for (const [id, { name }] of theirs) {
      expect(ours.userMessageName(Number(id))).toBe(name);
      expect(ours.USER_MESSAGE_NAMES).toContain(name);
    }
  });

  it("references of game events", () => {
    const source = declarations("eventtypes.js");
    const keys = new Set(
      [...source.matchAll(/(?:getBy\w+|entities\.get)\(event\.(\w+)\)/g)].map((m) => m[1]!),
    );
    const userKeys = { player: "userid", attacker: "attacker", assister: "assister", bot: "botid" };
    const covered = [
      ...Object.values(userKeys),
      "accountid",
      "funfact_player",
      "entityid",
      "entindex",
      "otherid",
      "hostage",
      "weapon_originalowner_xuid",
    ];
    expect(sorted(keys)).toEqual(sorted(covered));
  });

  it("item definitions and paint kits", () => {
    const { itemDefinitionIndexMap, paintKitIndexMap } =
      require("demofile/dist/entities/itemdefs") as {
        itemDefinitionIndexMap: Record<number, { itemName: string; className: string }>;
        paintKitIndexMap: Record<number, { name: string; tag: string }>;
      };
    for (const [index, { itemName, className }] of Object.entries(itemDefinitionIndexMap)) {
      expect(ours.itemInfo(Number(index))).toEqual({
        itemDefIndex: Number(index),
        className,
        displayName: itemName,
      });
    }
    for (const [index, { name, tag }] of Object.entries(paintKitIndexMap)) {
      expect(ours.paintKit(Number(index))).toEqual({
        index: Number(index),
        name,
        displayName: tag,
      });
    }
    expect(Object.keys(paintKitIndexMap)).toHaveLength(1112);
    expect(ours.itemInfo(6)).toBeUndefined();
    expect(ours.paintKit(1)).toBeUndefined();
  });
});
