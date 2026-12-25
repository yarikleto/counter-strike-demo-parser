import { describe, it, expect } from "vitest";
import _m0 from "protobufjs/minimal";
import { decodeSounds } from "../../../src/packet/SoundsDecoder.js";

/** Build a CSVCMsg_Sounds; each callback writes the fields one sound mentions. */
function message(...sounds: ((w: _m0.Writer) => void)[]): Uint8Array {
  const w = _m0.Writer.create();
  w.uint32(8).bool(false); // reliable_sound, skipped
  for (const write of sounds) {
    w.uint32(18).fork();
    write(w);
    w.ldelim();
  }
  return w.finish();
}

describe("decodeSounds", () => {
  it("fills fields the first sound leaves out with the engine's defaults", () => {
    const [sound] = decodeSounds(message((w) => w.uint32(88).uint32(12)));
    expect(sound).toEqual({
      soundIndex: 12,
      scriptHash: 0,
      entityId: 0,
      position: { x: 0, y: 0, z: 0 },
      volume: 1,
      pitch: 100,
      soundLevel: 75,
      channel: 6,
      flags: 0,
    });
  });

  it("inherits absent fields from the previous sound but honours an explicit zero", () => {
    const [first, second] = decodeSounds(
      message(
        (w) =>
          w.uint32(8).sint32(-10).uint32(32).uint32(127).uint32(56).int32(5).uint32(88).uint32(3),
        (w) => w.uint32(32).uint32(0),
      ),
    );
    expect(first).toMatchObject({ entityId: 5, position: { x: -80 }, volume: 1, soundIndex: 3 });
    expect(second).toMatchObject({ entityId: 5, position: { x: -80 }, volume: 0, soundIndex: 3 });
  });

  it("switches between a precached file and a script hash", () => {
    const sounds = decodeSounds(
      message(
        (w) => w.uint32(88).uint32(3),
        (w) => w.uint32(101).fixed32(0xdeadbeef),
        (w) => w.uint32(88).uint32(4),
      ),
    );
    expect(sounds.map((s) => [s.soundIndex, s.scriptHash])).toEqual([
      [3, 0],
      [0, 0xdeadbeef],
      [4, 0],
    ]);
  });

  it("starts every message from the defaults and skips unknown fields", () => {
    expect(decodeSounds(message((w) => w.uint32(32).uint32(10)))[0]!.volume).toBeCloseTo(10 / 127);
    const [sound] = decodeSounds(message((w) => w.uint32(45).float(0.5).uint32(88).uint32(1)));
    expect(sound).toMatchObject({ volume: 1, soundIndex: 1 });
  });
});
