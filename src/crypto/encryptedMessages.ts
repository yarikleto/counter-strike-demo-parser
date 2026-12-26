/**
 * Encrypted messages of official matchmaking demos.
 *
 * Valve's servers encrypt all-chat and some caster data with a key that the
 * game coordinator hands out separately, in the `match730_*.dem.info` file
 * next to the demo.
 */
import { CDataGCCStrike15V2MatchInfo } from "../generated/cstrike15_gcmessages.js";
import { IceCipher } from "./IceCipher.js";

export const ENCRYPTION_KEY_SIZE = 16;

export function extractPublicEncryptionKey(matchInfo: Uint8Array): Uint8Array | undefined {
  const info = CDataGCCStrike15V2MatchInfo.decode(matchInfo);
  const key = info.watchablematchinfo?.clDecryptdataKeyPub ?? 0n;
  return key === 0n ? undefined : encodeEncryptionKey(key);
}

/** The key's upper-case hex digits, as ASCII, are what the cipher is keyed with. */
export function encodeEncryptionKey(key: bigint): Uint8Array {
  return new TextEncoder().encode(key.toString(16).padStart(16, "0").toUpperCase());
}

/** Plain text: a padding length byte, the padding, a big-endian int32 length, the framed messages. */
export function decryptMessages(encrypted: Uint8Array, key: Uint8Array): Uint8Array | undefined {
  if (encrypted.length === 0 || encrypted.length % 8 !== 0) return undefined;
  const plain = new IceCipher(key).decrypt(encrypted);
  const lengthOffset = 1 + plain[0]!;
  const start = lengthOffset + 4;
  if (start > plain.length) return undefined;
  const length = new DataView(plain.buffer).getInt32(lengthOffset);
  return length === plain.length - start ? plain.subarray(start) : undefined;
}
