/**
 * State and messages that `demofile` offers and applications moving from it
 * rely on. The totals were cross-checked against demofile 2.10.0 on this
 * fixture: apart from purchases, both libraries report exactly these numbers.
 */
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DemoParser } from "../../src/node.js";
import type { Player } from "../../src/state/Player.js";
import { fixtureAvailable } from "./_fixture.js";

const FIXTURE = join(import.meta.dirname, "..", "fixtures", "de_nuke.dem");

describe.skipIf(!fixtureAvailable)("demofile parity on de_nuke.dem", () => {
  const parser = fixtureAvailable ? DemoParser.fromFile(FIXTURE) : new DemoParser(new Uint8Array());
  const counts = { purchases: 0, tempEntities: 0, sounds: 0, serverTicks: 0, userMessages: 0 };
  const items = new Map<string, number>();
  const tempClasses = new Map<string, number>();
  const tickEnds: number[] = [];
  const problems: string[] = [];
  const announced = new Map<string, string>();
  let soundsWithoutName = 0;
  let unpaid = 0;
  const buyers: Player[] = [];
  const money = new Map<number, number>();
  let bullet: { player: Player | undefined; origin: unknown } | undefined;
  let sampled = 0;
  let sawVelocity = false;
  let sawPlace = false;

  beforeAll(() => {
    parser.on("parserError", (e) => problems.push(e.message));
    parser.on("itemPurchased", (e) => {
      counts.purchases++;
      buyers.push(e.player);
      items.set(e.item, (items.get(e.item) ?? 0) + 1);
    });
    parser.on("tempEntity", ({ entity }) => {
      counts.tempEntities++;
      tempClasses.set(entity.className, (tempClasses.get(entity.className) ?? 0) + 1);
      if (entity.className === "CTEFireBullets" && bullet === undefined) {
        const slot = Number(entity.get("DT_TEFireBullets", "m_iPlayer") ?? 0) + 1;
        bullet = {
          player: parser.players.find((p) => p.slot === slot),
          origin: entity.get("DT_TEFireBullets", "m_vecOrigin"),
        };
      }
    });
    parser.on("sound", (e) => {
      counts.sounds++;
      if (e.file === undefined && e.scriptHash === 0) soundsWithoutName++;
    });
    parser.on("serverTick", () => counts.serverTicks++);
    parser.on("userMessage", () => counts.userMessages++);
    parser.on("conVarChanged", ({ name, value }) => announced.set(name, value));
    parser.on("tickEnd", (tick) => {
      tickEnds.push(tick);
      for (const buyer of buyers.splice(0)) {
        if (buyer.money >= (money.get(buyer.slot) ?? 0)) unpaid++;
      }
      for (const player of parser.players) money.set(player.slot, player.money);
      if (tick % 4096 !== 0) return;
      for (const player of parser.players) {
        if (player.userId === undefined) continue;
        sampled++;
        if (parser.playerByUserId(player.userId) !== player) problems.push("playerByUserId");
        const { activeWeapon, velocity } = player;
        if (activeWeapon !== undefined) {
          if (!player.weapons.includes(activeWeapon)) problems.push("active weapon not carried");
          if (!parser.weapons.includes(activeWeapon)) problems.push("weapon overlay not shared");
          if (parser.entityByHandle(player.activeWeaponHandle) !== activeWeapon.entity) {
            problems.push("entityByHandle");
          }
        }
        if (velocity !== undefined && Math.hypot(velocity.x, velocity.y) > 100) sawVelocity = true;
        if (player.placeName) sawPlace = true;
      }
    });
    parser.parseAll();
  });

  it("reports the totals demofile does, and only purchases that were paid for", () => {
    expect(problems).toEqual([]);
    // demofile reports 1302: it also counts what the game gives or carries over
    // when a round starts, which costs nothing.
    expect(counts.purchases).toBe(1134);
    expect(unpaid).toBe(0);
    expect(counts.sounds).toBe(60615);
    expect(counts.serverTicks).toBe(99503);
    expect(tempClasses.get("CTEFireBullets")).toBe(5817);
    expect(tempClasses.get("CTEWorldDecal")).toBe(3179);
    expect(counts.userMessages).toBeGreaterThan(0);
  });

  it("names purchases like the rest of the library", () => {
    expect(items.get("ak47")).toBe(38);
    expect(items.get("vesthelm")).toBe(189);
    expect(items.get("defuser")).toBe(40);
    expect([...items.keys()].filter((name) => /^(item|weapon)_/.test(name))).toEqual([]);
  });

  it("files purchases under the rounds of DemoResult", async () => {
    const { rounds } = await DemoParser.parse(FIXTURE);
    const bought = rounds.flatMap((r) => r.players.flatMap((p) => p.economy?.purchases ?? []));
    expect(bought.length).toBeGreaterThan(1050);
    expect(bought).toContain("ak47");
  });

  it("resolves names of sounds and the shooter of a bullet", () => {
    expect(soundsWithoutName).toBeLessThan(counts.sounds * 0.01);
    expect(bullet?.player).toBeDefined();
    expect(bullet?.origin).toMatchObject({ x: expect.any(Number) as number });
  });

  it("keeps player state, weapons and lookups consistent", () => {
    expect(sampled).toBeGreaterThan(50);
    expect(sawVelocity).toBe(true);
    expect(sawPlace).toBe(true);
  });

  it("ends every tick once, in order", () => {
    expect(new Set(tickEnds).size).toBe(tickEnds.length);
    expect(tickEnds.at(-1)).toBe(parser.currentTick);
  });

  it("knows the console variables and the tick rate", () => {
    expect(parser.conVars.size).toBe(63);
    expect(new Map(parser.conVars)).toEqual(announced);
    expect(parser.tickRate).toBe(parser.serverInfoState?.tickRate);
  });
});
