import { describe, expect, it } from "vitest";
import {
  CrosshairColor,
  CrosshairStyle,
  decodeCrosshairCode,
} from "../../../src/utils/Crosshair.js";
import { decodeShareCode } from "../../../src/utils/ShareCode.js";

describe("decodeShareCode", () => {
  it("decodes 18 bytes", () => {
    expect(decodeShareCode("CSGO-miBcy-2S2P7-h9var-ZqwE3-wmb3K")).toHaveLength(18);
  });

  it("keeps leading zero bytes", () => {
    expect(decodeShareCode("CSGO-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA")).toEqual(new Uint8Array(18));
    // The first digit is the least significant: B is 1.
    expect(decodeShareCode("CSGO-BAAAA-AAAAA-AAAAA-AAAAA-AAAAA")[17]).toBe(1);
  });

  it.each([
    "",
    "CZG0-TJ2Ft-7QNVV-UwtJJ-uNFVb-BVJGF",
    "CSGO-TJ2Ft-7QNVV-UwtJJ-uNFVb",
    "CSGO-TJ2Ft-7QNVV-UwtJJ-uNFVb-BVJG1", // 1 is not in the alphabet.
    "CSGO-TJ2Ft-7QNVV-UwtJJ-uNFVb-BVJGG ",
    "CSGO-99999-99999-99999-99999-99999", // More than 18 bytes.
  ])("rejects %j", (code) => {
    expect(() => decodeShareCode(code)).toThrow("Invalid share code");
  });
});

describe("decodeCrosshairCode", () => {
  // The first 17 values of each are those of demofile's own tests.
  it.each([
    [
      "CSGO-miBcy-2S2P7-h9var-ZqwE3-wmb3K",
      {
        alpha: 205,
        blue: 47,
        gap: 1,
        green: 253,
        hasAlpha: false,
        hasCenterDot: true,
        hasOutline: true,
        innerSplitAlpha: 1,
        isTStyle: false,
        length: 3,
        outerSplitAlpha: 0.5,
        outline: 1,
        red: 55,
        splitDistance: 7,
        splitSizeRatio: 0.3,
        style: CrosshairStyle.ClassicDynamic,
        thickness: 0.5,
      },
    ],
    [
      "CSGO-TJ2Ft-7QNVV-UwtJJ-uNFVb-BVJGG",
      {
        alpha: 36,
        blue: 184,
        gap: -3.5,
        green: 64,
        hasAlpha: true,
        hasCenterDot: false,
        hasOutline: false,
        innerSplitAlpha: 0.1,
        isTStyle: true,
        length: 6.1,
        outerSplitAlpha: 0.8,
        outline: 2,
        red: 123,
        splitDistance: 12,
        splitSizeRatio: 0.5,
        style: CrosshairStyle.Classic,
        thickness: 4.8,
      },
    ],
  ])("decodes %s", (code, expected) => {
    const info = decodeCrosshairCode(code);
    expect(info).toMatchObject(expected);
    expect(Object.values(CrosshairColor)).toContain(info.color);
    expect(typeof info.followsRecoil).toBe("boolean");
    expect(typeof info.usesWeaponGap).toBe("boolean");
  });

  it("rejects a share code of something else", () => {
    expect(() => decodeCrosshairCode("CSGO-TJ2Ft-7QNVV-UwtJJ-uNFVb-BVJGF")).toThrow(
      "Not a crosshair code",
    );
  });
});
