/**
 * Set DEMOFILE_DEMOS to a folder of .dem files to compare those as well. The name of a demo
 * recorded by a player has to contain "pov".
 */
import { readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { FIXTURE_PATH, fixtureAvailable } from "../_fixture.js";
import { recordOurs, recordTheirs } from "./_recordings.js";
import type { Recording } from "./_recordings.js";

type Values = Record<string, unknown>;

const extraFolder = process.env.DEMOFILE_DEMOS;
const demos = [
  ...(fixtureAvailable ? [FIXTURE_PATH] : []),
  ...(extraFolder === undefined
    ? []
    : readdirSync(extraFolder)
        .filter((f) => f.endsWith(".dem"))
        .map((f) => join(extraFolder, f))),
].map((path) => ({ name: basename(path), path, isPov: basename(path).includes("pov") }));

function missingFrom(b: readonly string[], a: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const l of b) counts.set(l, (counts.get(l) ?? 0) + 1);
  return a.filter((l) => {
    const count = counts.get(l) ?? 0;
    counts.set(l, count - 1);
    return count <= 0;
  });
}

function firstDifferences(theirs: readonly string[], ours: readonly string[]): unknown {
  if (theirs.length === ours.length && theirs.every((l, i) => l === ours[i])) return undefined;
  return {
    theirs: theirs.length,
    ours: ours.length,
    onlyTheirs: missingFrom(ours, theirs).slice(0, 3),
    onlyOurs: missingFrom(theirs, ours).slice(0, 3),
  };
}

/** demofile computes with 64-bit floats what the game has in 32 bits. */
function isSame(theirs: unknown, ours: unknown): boolean {
  if (typeof theirs === "number" && typeof ours === "number") {
    return Math.abs(theirs - ours) <= 1e-6 * Math.max(1, Math.abs(theirs));
  }
  if (typeof theirs === "object" && typeof ours === "object" && theirs && ours) {
    // demofile gives two-dimensional vectors a z of 0.
    return Object.entries(theirs).every(
      ([key, v]) => isSame(v, (ours as Values)[key]) || (key === "z" && v === 0),
    );
  }
  return theirs === ours;
}

/** Our getters return these where demofile returns `undefined` or throws. */
const isEmpty = (v: unknown): boolean =>
  v === undefined || v === 0 || v === "" || (Array.isArray(v) && v.length === 0);

function differences(
  theirs: ReadonlyMap<string, Values>,
  ours: ReadonlyMap<string, Values>,
  accept: (member: string, theirs: unknown, ours: unknown, all: Values) => boolean,
): string[] {
  const found: string[] = [];
  for (const [key, values] of theirs) {
    const mine = ours.get(key);
    if (mine === undefined) {
      found.push(`${key} is missing`);
      continue;
    }
    for (const member of new Set([...Object.keys(values), ...Object.keys(mine)])) {
      const [a, b] = [values[member], mine[member]];
      if (isSame(a, b) || (isEmpty(a) && isEmpty(b)) || accept(member, a, b, mine)) continue;
      found.push(`${key} ${member}: ${JSON.stringify(a)} | ${JSON.stringify(b)}`);
    }
  }
  return found;
}

const words = (line: string): string[] => line.split(" ");

describe.skipIf(demos.length === 0).each(demos)("same as demofile on $name", (demo) => {
  let theirs: Recording;
  let ours: Recording;

  beforeAll(async () => {
    theirs = await recordTheirs(demo.path, demo.isPov);
    ours = recordOurs(demo.path);
  }, 600_000);

  const kind = (prefix: string, from: Recording["samples"]): Map<string, Values> =>
    new Map([...from].filter(([key]) => key.startsWith(prefix)));

  it("header, tick rate, recorder", () => {
    expect(ours.header).toEqual(theirs.header);
    expect(ours.tickRate).toBe(theirs.tickRate);
    expect(ours.recorder).toBe(theirs.recorder);
    expect(ours.recorder !== undefined).toBe(demo.isPov);
  });

  it("how the demo ends", () => {
    expect(ours.end).toEqual(theirs.end);
  });

  it.each([
    ["server classes", "class"],
    ["created entities", "create"],
    ["deleted entities", "delete"],
    ["temporary entities", "tempent"],
    ["string tables", "string"],
    ["game events", "event"],
    ["user messages", "usermessage"],
    ["user commands", "usercmd"],
    ["detonating molotovs", "molotov"],
    ["number of network messages", "message counts"],
  ])("%s", (_, log) => {
    expect(firstDifferences(theirs.log[log] ?? [], ours.log[log] ?? [])).toBeUndefined();
  });

  it("ticks", () => {
    // demofile also announces the tick of a last packet that is cut off.
    const last = theirs.log.tickstart!.length - (ours.end!.incomplete ? 1 : 0);
    expect(ours.log.tickstart!.length).toBeGreaterThanOrEqual(last);
    const count = ours.log.tickstart!.length;
    expect(
      firstDifferences(theirs.log.tickstart!.slice(0, count), ours.log.tickstart!),
    ).toBeUndefined();
  });

  it("content of network messages", () => {
    const types = Object.keys(theirs.log).filter((log) => log.startsWith("message svc_"));
    expect(types.length).toBeGreaterThan(10);
    for (const log of types) {
      expect(firstDifferences(theirs.log[log]!, ours.log[log] ?? []), log).toBeUndefined();
    }
  });

  it("changed props, with their old values", () => {
    // demofile also reports the props an entity is created with. In demos of
    // players its old values are wrong: it first resets an entity that comes
    // back into view, so every such change looks like one from the baseline.
    if (demo.isPov) return;
    const created = new Set(theirs.log.create!.map((line) => words(line).slice(0, 2).join(" ")));
    const updates = theirs.log.change!.filter(
      (line) => !created.has(words(line).slice(0, 2).join(" ")),
    );
    expect(updates.length).toBeGreaterThan(10_000);
    expect(firstDifferences(updates, ours.log.change!)).toBeUndefined();
  });

  it("console variables", () => {
    // demofile misses those announced by the server_cvar game event.
    const announced = ours.log.event!.filter((line) => words(line)[1] === '"server_cvar"');
    expect(missingFrom(ours.log.convar!, theirs.log.convar!)).toEqual([]);
    expect(ours.log.convar!.length - theirs.log.convar!.length).toBeLessThanOrEqual(
      announced.length,
    );
    for (const name of theirs.conVars.keys()) expect(ours.conVars.has(name)).toBe(true);
  });

  it("what game events refer to", () => {
    const parse = (line: string): Values => JSON.parse(line.slice(line.indexOf("{"))) as Values;
    const wrong: string[] = [];
    let compared = 0;
    theirs.log.references!.forEach((line, i) => {
      const mine = parse(ours.log.references![i]!);
      for (const [key, value] of Object.entries(parse(line))) {
        compared++;
        if (mine[key] === value) continue;
        // Bots have no SteamID, so demofile takes any of them for the owner.
        const event = parse(theirs.log.event![i]!);
        if (key === "originalOwner" && event.weapon_originalowner_xuid === "0") continue;
        wrong.push(`${line} | ${key}: ${String(mine[key])}`);
      }
    });
    expect(compared).toBeGreaterThan(10_000);
    // A grenade that is deleted in the very packet that announces its end is
    // gone here, while demofile keeps it until the end of the packet.
    expect(wrong.filter((l) => !/smokegrenade_expired.* entity: undefined/.test(l))).toEqual([]);
    expect(wrong.length).toBeLessThanOrEqual(1);
  });

  it("purchases", () => {
    const mine = ours.log.purchase!;
    if (demo.isPov) {
      // demofile repeats purchases of players in sight for several ticks and
      // misses those of all others. It is right about the recorder.
      const recorder = String(ours.recorder);
      const items = (log: string[]): string[] =>
        log.filter((l) => words(l)[1] === recorder).map((l) => words(l)[2]!);
      expect(items(mine)).toEqual(items(theirs.log.purchase!));
      const announced = ours.log.references!.filter(
        (l) => words(l)[1] === '"item_purchase"' && l.includes('"player"'),
      );
      expect(mine).toHaveLength(announced.length);
      return;
    }
    // demofile counts the items players are given in warmup, at round starts
    // and by the game mode as bought; and names some weapons by the one
    // whose loadout slot they take.
    const variants: Record<string, string> = { 23: "33", 60: "16", 61: "32", 63: "3", 64: "1" };
    const baseItem = (line: string): string => {
      const [tick, player, item] = words(line) as [string, string, string];
      return `${tick} ${player} ${variants[item] ?? item}`;
    };
    const cz = (line: string): string => line.replace(/ 30$/, " 3"); // Tec-9's slot.
    expect(
      missingFrom(theirs.log.purchase!.map(baseItem).map(cz), mine.map(baseItem).map(cz)),
    ).toEqual([]);
    expect(mine.length).toBeGreaterThan(0.85 * theirs.log.purchase!.length);
  });

  it("grenade trajectories", () => {
    // demofile's crash on grenades that go off out of the recorder's sight.
    if (demo.isPov) {
      expect(ours.trajectories.length).toBeGreaterThan(100);
      return;
    }
    expect(theirs.trajectories.length).toBeGreaterThan(300);
    const mine = new Map(ours.trajectories.map((t) => [`${t.projectile} ${t.tick}`, t]));
    for (const { projectile, tick, type, thrower, points } of theirs.trajectories) {
      const trajectory = mine.get(`${projectile} ${tick}`);
      expect(trajectory).toMatchObject({ type, thrower });
      // Theirs has the throw, the bounces and the end; ours every tick.
      const passed = new Set(trajectory!.points.map((p) => JSON.stringify([p.x, p.y, p.z])));
      for (const p of points) expect(passed).toContain(JSON.stringify([p.x, p.y, p.z]));
    }
    expect(ours.trajectories.filter((t) => t.tick !== undefined)).toHaveLength(
      theirs.trajectories.length,
    );
  });

  it("every prop of every entity", () => {
    const wrong = differences(theirs.props, ours.props, (prop, a, b, all) => {
      // demofile mixes up the copies of a table that a class embeds twice;
      // "#" marks the second one.
      if (prop.endsWith("#") || `${prop}#` in all) return true;
      // demofile takes the bytes of UTF-8 text for characters.
      return typeof a === "string" && Buffer.from(a, "latin1").toString("utf8") === b;
    });
    expect(theirs.props.size).toBeGreaterThan(2000);
    expect(ours.props.size).toBe(theirs.props.size);
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it.each(["entity", "base", "weapon", "projectile", "team", "rules"])("getters: %s", (name) => {
    const mine = kind(name, ours.samples);
    const reference = kind(name, theirs.samples);
    // CFuncRotating has its position in a table of its own, where demofile
    // does not look.
    const accept = (member: string, a: unknown): boolean =>
      member === "position" && a === undefined;
    if (name !== "projectile") expect(mine.size).toBeGreaterThan(0);
    expect(mine.size).toBe(reference.size);
    expect(differences(reference, mine, accept).slice(0, 5)).toEqual([]);
  });

  it("getters: player", () => {
    const styles = ["Default", "DefaultStatic", "Classic", "ClassicDynamic", "ClassicStatic"];
    const wrong = differences(
      kind("player", theirs.samples),
      kind("player", ours.samples),
      (member, a, b) => {
        switch (member) {
          case "crosshairInfo": {
            const info = b as Values;
            return isSame(a, { ...info, style: styles[info.style as number] });
          }
          case "matchStats":
            // demofile lists rounds in the order they were first sent.
            return isSame(byColumn(a), byColumn(b));
          case "velocity":
          case "speed":
            // Zero where it is not known.
            return demo.isPov && b === undefined;
          case "clanTag":
          case "name":
            return Buffer.from(String(a), "latin1").toString("utf8") === b;
          default:
            return false;
        }
      },
    );
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});

function byColumn(rounds: unknown): Values {
  const columns: Record<string, number[]> = {};
  for (const round of rounds as Record<string, number>[]) {
    for (const [stat, value] of Object.entries(round)) (columns[stat] ??= []).push(value);
  }
  for (const values of Object.values(columns)) values.sort((a, b) => a - b);
  return columns;
}
