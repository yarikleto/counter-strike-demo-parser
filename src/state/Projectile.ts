export type ProjectileType = "he" | "flash" | "smoke" | "molotov" | "incendiary" | "decoy";

/**
 * Model name fragments. The full paths are not stable: `w_eq_*_dropped.mdl`
 * and `w_eq_*_thrown.mdl` both occur, depending on the game's version.
 */
const TYPES: readonly (readonly [string, ProjectileType])[] = [
  ["fraggrenade", "he"],
  ["flashbang", "flash"],
  ["smokegrenade", "smoke"],
  ["incendiarygrenade", "incendiary"],
  ["molotov", "molotov"],
  ["decoy", "decoy"],
];

export function projectileTypeOfModel(model: string): ProjectileType | undefined {
  return TYPES.find(([fragment]) => model.includes(`w_eq_${fragment}`))?.[1];
}

export const PROJECTILE_TABLE = "DT_BaseCSGrenadeProjectile";

const MOLOTOV_LOOP_SCRIPT_HASH = 1051353634;

/**
 * Whether a sound is the burning loop of a molotov in flight. The server
 * stops it when the bottle breaks, which is the only trace of the detonation
 * in GOTV demos: they lack the `molotov_detonate` game event.
 */
export function isMolotovLoop(scriptHash: number, file: string | undefined): boolean {
  return scriptHash === 0
    ? file?.endsWith("weapons/molotov/fire_loop_1.wav") === true
    : scriptHash === MOLOTOV_LOOP_SCRIPT_HASH;
}
