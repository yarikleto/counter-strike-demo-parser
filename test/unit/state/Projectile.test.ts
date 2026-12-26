import { describe, expect, it } from "vitest";
import { isMolotovLoop, projectileTypeOfModel } from "../../../src/state/Projectile.js";

describe("projectileTypeOfModel", () => {
  it.each([
    ["models/Weapons/w_eq_fraggrenade_dropped.mdl", "he"],
    ["models/Weapons/w_eq_fraggrenade_thrown.mdl", "he"],
    ["models/Weapons/w_eq_flashbang_dropped.mdl", "flash"],
    ["models/Weapons/w_eq_smokegrenade_thrown.mdl", "smoke"],
    ["models/Weapons/w_eq_molotov_dropped.mdl", "molotov"],
    ["models/Weapons/w_eq_incendiarygrenade_dropped.mdl", "incendiary"],
    ["models/Weapons/w_eq_decoy_dropped.mdl", "decoy"],
    // demofile throws on these and stops parsing.
    ["models/weapons/w_eq_snowball_dropped.mdl", undefined],
    ["", undefined],
  ])("%s is %s", (model, type) => {
    expect(projectileTypeOfModel(model)).toBe(type);
  });
});

describe("isMolotovLoop", () => {
  it("knows the sound by its script or by its file", () => {
    expect(isMolotovLoop(1051353634, undefined)).toBe(true);
    expect(isMolotovLoop(0, ")weapons/molotov/fire_loop_1.wav")).toBe(true);
    expect(isMolotovLoop(0, "weapons/molotov/fire_loop_fadeout_01.wav")).toBe(false);
    expect(isMolotovLoop(0, undefined)).toBe(false);
    expect(isMolotovLoop(7, ")weapons/molotov/fire_loop_1.wav")).toBe(false);
  });
});
