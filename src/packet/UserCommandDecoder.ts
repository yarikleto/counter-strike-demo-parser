/** Commands are encoded against an empty one: a field missing on the wire has its default value. */
import { BitReader } from "../reader/BitReader.js";
import type { Vector3 } from "../properties/Property.js";

export const UserCommandButtons = Object.freeze({
  Attack: 1 << 0,
  Jump: 1 << 1,
  Duck: 1 << 2,
  Forward: 1 << 3,
  Back: 1 << 4,
  Use: 1 << 5,
  Cancel: 1 << 6,
  Left: 1 << 7,
  Right: 1 << 8,
  MoveLeft: 1 << 9,
  MoveRight: 1 << 10,
  Attack2: 1 << 11,
  Run: 1 << 12,
  Reload: 1 << 13,
  Alt1: 1 << 14,
  Alt2: 1 << 15,
  Score: 1 << 16,
  Speed: 1 << 17,
  Walk: 1 << 18,
  Zoom: 1 << 19,
  Weapon1: 1 << 20,
  Weapon2: 1 << 21,
  BullRush: 1 << 22,
  Grenade1: 1 << 23,
  Grenade2: 1 << 24,
  LookSpin: 1 << 25,
});

export interface UserCommand {
  readonly commandNumber: number;
  readonly tickCount: number;
  /** `x` is pitch, `y` is yaw, `z` is roll, in degrees. */
  readonly viewAngles: Vector3;
  readonly aimDirection: Vector3;
  readonly forwardMove: number;
  readonly sideMove: number;
  readonly upMove: number;
  readonly buttons: number;
  readonly impulse: number;
  /** Entity id of the weapon being switched to, or 0. */
  readonly weaponSelect: number;
  readonly weaponSubtype: number;
  readonly mouseDeltaX: number;
  readonly mouseDeltaY: number;
}

const WEAPON_ENTITY_BITS = 11;
const WEAPON_SUBTYPE_BITS = 6;

export function decodeUserCommand(data: Uint8Array): UserCommand {
  const reader = new BitReader(data);
  const optional = (read: () => number, fallback: number): number =>
    reader.readBit() === 1 ? read() : fallback;
  const uint32 = (): number => reader.readBits(32);
  const float = (): number => optional(() => reader.readBitFloat(), 0);
  const int16 = (): number => optional(() => reader.readSignedBits(16), 0);
  const vector = (): Vector3 => ({ x: float(), y: float(), z: float() });

  // These two are encoded against the previous value plus one.
  const commandNumber = optional(uint32, 1);
  const tickCount = optional(uint32, 1);
  const viewAngles = vector();
  const aimDirection = vector();
  const forwardMove = float();
  const sideMove = float();
  const upMove = float();
  const buttons = optional(uint32, 0);
  const impulse = optional(() => reader.readBits(8), 0);
  let weaponSelect = 0;
  let weaponSubtype = 0;
  if (reader.readBit() === 1) {
    weaponSelect = reader.readBits(WEAPON_ENTITY_BITS);
    weaponSubtype = optional(() => reader.readBits(WEAPON_SUBTYPE_BITS), 0);
  }
  return {
    commandNumber,
    tickCount,
    viewAngles,
    aimDirection,
    forwardMove,
    sideMove,
    upMove,
    buttons,
    impulse,
    weaponSelect,
    weaponSubtype,
    mouseDeltaX: int16(),
    mouseDeltaY: int16(),
  };
}
