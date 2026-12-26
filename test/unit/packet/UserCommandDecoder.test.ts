import { describe, expect, it } from "vitest";
import { UserCommandButtons, decodeUserCommand } from "../../../src/packet/UserCommandDecoder.js";
import { BitWriter } from "../_helpers/BitWriter.js";

const zero = { x: 0, y: 0, z: 0 };

describe("decodeUserCommand", () => {
  it("fills in what is not sent", () => {
    expect(decodeUserCommand(new Uint8Array(3))).toEqual({
      commandNumber: 1,
      tickCount: 1,
      viewAngles: zero,
      aimDirection: zero,
      forwardMove: 0,
      sideMove: 0,
      upMove: 0,
      buttons: 0,
      impulse: 0,
      weaponSelect: 0,
      weaponSubtype: 0,
      mouseDeltaX: 0,
      mouseDeltaY: 0,
    });
  });

  it("decodes every field", () => {
    const writer = new BitWriter();
    writer.writeBit(1).writeBits(622, 32);
    writer.writeBit(1).writeBits(0xfffffff0, 32);
    for (const v of [-12.5, 180, 0.25, 1, 2, 3, 450, -450, 320]) writer.writeBit(1).writeFloat32(v);
    writer.writeBit(1).writeBits(UserCommandButtons.Attack | UserCommandButtons.LookSpin, 32);
    writer.writeBit(1).writeBits(100, 8);
    writer.writeBit(1).writeBits(1500, 11).writeBit(1).writeBits(5, 6);
    writer.writeBit(1).writeBits(-7 & 0xffff, 16);
    writer.writeBit(1).writeBits(300, 16);
    expect(decodeUserCommand(writer.toUint8Array())).toEqual({
      commandNumber: 622,
      tickCount: 0xfffffff0,
      viewAngles: { x: -12.5, y: 180, z: 0.25 },
      aimDirection: { x: 1, y: 2, z: 3 },
      forwardMove: 450,
      sideMove: -450,
      upMove: 320,
      buttons: UserCommandButtons.Attack | UserCommandButtons.LookSpin,
      impulse: 100,
      weaponSelect: 1500,
      weaponSubtype: 5,
      mouseDeltaX: -7,
      mouseDeltaY: 300,
    });
  });

  it("throws when it is cut short", () => {
    expect(() => decodeUserCommand(Uint8Array.of(1, 2))).toThrow(RangeError);
  });
});
