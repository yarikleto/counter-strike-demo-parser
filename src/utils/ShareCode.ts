const ALPHABET = "ABCDEFGHJKLMNOPQRSTUVWXYZabcdefhijkmnopqrstuvwxyz23456789";
const PATTERN = new RegExp(`^CSGO(-[${ALPHABET}]{5}){5}$`);
const BYTE_LENGTH = 18;

export function decodeShareCode(code: string): Uint8Array {
  if (!PATTERN.test(code)) throw new Error(`Invalid share code: "${code}"`);
  const digits = code.slice(5).replaceAll("-", "");
  let value = 0n;
  // The first digit is the least significant one.
  for (let i = digits.length - 1; i >= 0; i--) {
    value = value * BigInt(ALPHABET.length) + BigInt(ALPHABET.indexOf(digits[i]!));
  }
  const bytes = new Uint8Array(BYTE_LENGTH);
  for (let i = BYTE_LENGTH - 1; i >= 0; i--) {
    bytes[i] = Number(value & 0xffn);
    value >>= 8n;
  }
  // 25 digits can hold slightly more than 18 bytes.
  if (value !== 0n) throw new Error(`Invalid share code: "${code}"`);
  return bytes;
}
