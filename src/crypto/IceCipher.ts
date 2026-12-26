/**
 * ICE, the 64-bit block cipher by Matthew Kwan (public domain, 1996) that
 * Source uses for `svc_EncryptedData`. Only decryption, and only what demos
 * need: whole 8-byte blocks in ECB mode.
 *
 * @see http://www.darkside.com.au/ice/
 */
const S_MOD = [
  [333, 313, 505, 369],
  [379, 375, 319, 391],
  [361, 445, 451, 397],
  [397, 425, 395, 505],
] as const;
const S_XOR = [
  [0x83, 0x85, 0x9b, 0xcd],
  [0xcc, 0xa7, 0xad, 0x41],
  [0x4b, 0x2e, 0xd4, 0x33],
  [0xea, 0xcb, 0x2e, 0x04],
] as const;
const P_BOX = [
  0, 7, 10, 13, 19, 21, 24, 30, 3, 5, 8, 14, 16, 23, 26, 29, 2, 4, 9, 15, 17, 22, 27, 28, 1, 6, 11,
  12, 18, 20, 25, 31,
] as const;
const KEY_ROTATION = [0, 1, 2, 3, 2, 1, 3, 0, 1, 3, 2, 0, 3, 1, 0, 2] as const;

const BLOCK_SIZE = 8;

function gfMultiply(a: number, b: number, m: number): number {
  let result = 0;
  while (b !== 0) {
    if (b & 1) result ^= a;
    a <<= 1;
    b >>>= 1;
    if (a >= 256) a ^= m;
  }
  return result;
}

function gfPower7(b: number, m: number): number {
  const b2 = gfMultiply(b, b, m);
  const b3 = gfMultiply(b, b2, m);
  return gfMultiply(b, gfMultiply(b3, b3, m), m);
}

function permute(x: number): number {
  let result = 0;
  for (let i = 0; i < 32; i++) {
    if ((x >>> i) & 1) result |= 1 << P_BOX[i]!;
  }
  return result;
}

let sBoxes: readonly Int32Array[] | undefined;

function getSBoxes(): readonly Int32Array[] {
  sBoxes ??= [0, 1, 2, 3].map((box) =>
    Int32Array.from({ length: 1024 }, (_, i) => {
      const column = (i >>> 1) & 0xff;
      const row = (i & 1) | ((i & 0x200) >>> 8);
      const value = gfPower7(column ^ S_XOR[box]![row]!, S_MOD[box]![row]!);
      return permute(value << (24 - box * 8));
    }),
  );
  return sBoxes;
}

export class IceCipher {
  private readonly schedule: Int32Array;
  private readonly rounds: number;

  /** @param key 8 bytes per level; Source uses level 2, i.e. 16 bytes. */
  constructor(key: Uint8Array) {
    if (key.length === 0 || key.length % 8 !== 0) {
      throw new RangeError(`IceCipher: key must be a multiple of 8 bytes long, got ${key.length}`);
    }
    const level = key.length / 8;
    this.rounds = level * 16;
    this.schedule = new Int32Array(this.rounds * 3);
    for (let i = 0; i < level; i++) {
      const words = [3, 2, 1, 0].map((w) => (key[i * 8 + w * 2]! << 8) | key[i * 8 + w * 2 + 1]!);
      this.buildRounds(words, i * 8, 0);
      this.buildRounds(words, this.rounds - 8 - i * 8, 8);
    }
  }

  private buildRounds(words: number[], firstRound: number, rotation: number): void {
    for (let i = 0; i < 8; i++) {
      const start = KEY_ROTATION[rotation + i]!;
      const at = (firstRound + i) * 3;
      for (let j = 0; j < 15; j++) {
        for (let k = 0; k < 4; k++) {
          const w = (start + k) & 3;
          const bit = words[w]! & 1;
          this.schedule[at + (j % 3)] = (this.schedule[at + (j % 3)]! << 1) | bit;
          words[w] = (words[w]! >>> 1) | ((bit ^ 1) << 15);
        }
      }
    }
  }

  private round(p: number, round: number): number {
    const left = ((p >>> 16) & 0x3ff) | (((p >>> 14) | (p << 18)) & 0xffc00);
    const right = (p & 0x3ff) | ((p << 2) & 0xffc00);
    const at = round * 3;
    const salt = this.schedule[at + 2]! & (left ^ right);
    const l = salt ^ left ^ this.schedule[at]!;
    const r = salt ^ right ^ this.schedule[at + 1]!;
    const [s0, s1, s2, s3] = getSBoxes() as [Int32Array, Int32Array, Int32Array, Int32Array];
    return s0[l >>> 10]! | s1[l & 0x3ff]! | s2[r >>> 10]! | s3[r & 0x3ff]!;
  }

  decrypt(input: Uint8Array): Uint8Array {
    if (input.length % BLOCK_SIZE !== 0) {
      throw new RangeError(`IceCipher: input is not a multiple of 8 bytes long (${input.length})`);
    }
    const source = new DataView(input.buffer, input.byteOffset, input.byteLength);
    const output = new Uint8Array(input.length);
    const target = new DataView(output.buffer);
    for (let offset = 0; offset < input.length; offset += BLOCK_SIZE) {
      let l = source.getInt32(offset);
      let r = source.getInt32(offset + 4);
      for (let i = this.rounds - 1; i > 0; i -= 2) {
        l ^= this.round(r, i);
        r ^= this.round(l, i - 1);
      }
      target.setInt32(offset, r);
      target.setInt32(offset + 4, l);
    }
    return output;
  }
}
