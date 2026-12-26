import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { IceCipher } from "../../../src/crypto/IceCipher.js";
import {
  decryptMessages,
  encodeEncryptionKey,
  extractPublicEncryptionKey,
} from "../../../src/crypto/encryptedMessages.js";
import { CDataGCCStrike15V2MatchInfo } from "../../../src/generated/cstrike15_gcmessages.js";
import { encryptMessages } from "../_helpers/encrypt.js";

const require = createRequire(import.meta.url);
const hex = (text: string): Uint8Array => Uint8Array.from(Buffer.from(text, "hex"));

describe("IceCipher", () => {
  it("decrypts the reference vector of level 1", () => {
    const cipher = new IceCipher(hex("deadbeef01234567"));
    expect(cipher.decrypt(hex("7d6ef1ef30d47a96"))).toEqual(hex("fedcba9876543210"));
  });

  it.each([1, 2, 3])("agrees with demofile at level %i", (level) => {
    const { IceKey } = require("demofile/dist/icekey") as {
      IceKey: new (level: number) => {
        set(key: Uint8Array): void;
        encrypt(plain: Uint8Array, cipher: Uint8Array): void;
      };
    };
    const key = Uint8Array.from({ length: level * 8 }, (_, i) => (i * 73 + 41) & 255);
    const theirs = new IceKey(level);
    theirs.set(key);
    const plain = Uint8Array.from({ length: 8 }, (_, i) => (i * 31 + level) & 255);
    const encrypted = new Uint8Array(8);
    theirs.encrypt(plain, encrypted);
    const twice = Uint8Array.from([...encrypted, ...encrypted]);
    expect(new IceCipher(key).decrypt(twice)).toEqual(Uint8Array.from([...plain, ...plain]));
  });

  it("rejects keys and data of the wrong length", () => {
    expect(() => new IceCipher(new Uint8Array(5))).toThrow(RangeError);
    expect(() => new IceCipher(new Uint8Array(0))).toThrow(RangeError);
    expect(() => new IceCipher(new Uint8Array(8)).decrypt(new Uint8Array(9))).toThrow(RangeError);
  });
});

describe("extractPublicEncryptionKey", () => {
  const matchInfo = (key: bigint): Uint8Array =>
    CDataGCCStrike15V2MatchInfo.encode({
      roundstatsall: [],
      watchablematchinfo: { clDecryptdataKeyPub: key },
    } as unknown as CDataGCCStrike15V2MatchInfo).finish();

  it("gives the key's 16 hex digits, padded", () => {
    const key = extractPublicEncryptionKey(matchInfo(561318910229987923n));
    expect(Buffer.from(key!).toString()).toBe("07CA349329F7C253");
    expect(encodeEncryptionKey(1n)).toHaveLength(16);
  });

  it("gives nothing when there is none", () => {
    expect(extractPublicEncryptionKey(matchInfo(0n))).toBeUndefined();
    expect(extractPublicEncryptionKey(new Uint8Array())).toBeUndefined();
  });
});

describe("decryptMessages", () => {
  const key = encodeEncryptionKey(561318910229987923n);
  const messages = Uint8Array.of(1, 2, 3, 4, 5, 6, 7);

  it("strips the padding", () => {
    expect(decryptMessages(encryptMessages(messages, key), key)).toEqual(messages);
  });

  it("gives nothing for a wrong key or a corrupt message", () => {
    const encrypted = encryptMessages(messages, key);
    expect(decryptMessages(encrypted, encodeEncryptionKey(5n))).toBeUndefined();
    expect(decryptMessages(encrypted.subarray(1), key)).toBeUndefined();
    expect(decryptMessages(new Uint8Array(), key)).toBeUndefined();
  });
});
