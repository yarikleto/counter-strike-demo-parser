import { decodeShareCode } from "./ShareCode.js";

export enum CrosshairStyle {
  Default = 0,
  DefaultStatic = 1,
  Classic = 2,
  ClassicDynamic = 3,
  ClassicStatic = 4,
  Legacy = 5,
}

export enum CrosshairColor {
  Red = 0,
  Green = 1,
  Yellow = 2,
  Blue = 3,
  Cyan = 4,
  Custom = 5,
}

export interface CrosshairInfo {
  readonly style: CrosshairStyle;
  readonly color: CrosshairColor;
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
  readonly hasAlpha: boolean;
  readonly length: number;
  readonly thickness: number;
  readonly gap: number;
  readonly usesWeaponGap: boolean;
  readonly fixedGap: number;
  readonly hasOutline: boolean;
  readonly outline: number;
  readonly hasCenterDot: boolean;
  readonly isTStyle: boolean;
  readonly followsRecoil: boolean;
  readonly splitDistance: number;
  readonly innerSplitAlpha: number;
  readonly outerSplitAlpha: number;
  readonly splitSizeRatio: number;
}

export function decodeCrosshairCode(code: string): CrosshairInfo {
  const bytes = decodeShareCode(code);
  const [checksum, , gap, outline, red, green, blue, alpha, split, fixedGap] = bytes as unknown as [
    ...(readonly [number, number, number, number, number, number, number, number, number, number]),
  ];
  const sum = bytes.subarray(1).reduce((a, b) => a + b, 0) & 0xff;
  if (sum !== checksum) throw new Error(`Not a crosshair code: "${code}"`);
  const flags = bytes[13]! >> 4;
  return {
    style: (bytes[13]! & 0xf) >> 1,
    color: bytes[10]! & 7,
    red,
    green,
    blue,
    alpha,
    hasAlpha: (flags & 4) !== 0,
    length: (((bytes[15]! & 0x1f) << 8) | bytes[14]!) / 10,
    thickness: bytes[12]! / 10,
    gap: int8(gap) / 10,
    usesWeaponGap: (flags & 2) !== 0,
    fixedGap: int8(fixedGap) / 10,
    hasOutline: (bytes[10]! & 8) !== 0,
    outline: outline / 2,
    hasCenterDot: (flags & 1) !== 0,
    isTStyle: (flags & 8) !== 0,
    followsRecoil: (split & 0x80) !== 0,
    splitDistance: split & 0x7f,
    innerSplitAlpha: (bytes[10]! >> 4) / 10,
    outerSplitAlpha: (bytes[11]! & 0xf) / 10,
    splitSizeRatio: (bytes[11]! >> 4) / 10,
  };
}

function int8(byte: number): number {
  return (byte << 24) >> 24;
}
