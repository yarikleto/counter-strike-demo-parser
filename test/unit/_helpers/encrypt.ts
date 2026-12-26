import { createRequire } from "node:module";

const { IceKey } = createRequire(import.meta.url)("demofile/dist/icekey") as {
  IceKey: new (level: number) => {
    set(key: Uint8Array): void;
    encrypt(plain: Uint8Array, cipher: Uint8Array): void;
  };
};

export function encryptMessages(messages: Uint8Array, key: Uint8Array): Uint8Array {
  const padding = (8 - ((messages.length + 5) % 8)) % 8;
  const plain = new Uint8Array(1 + padding + 4 + messages.length);
  plain[0] = padding;
  plain.fill(0xaa, 1, 1 + padding);
  new DataView(plain.buffer).setInt32(1 + padding, messages.length);
  plain.set(messages, 5 + padding);

  const cipher = new IceKey(key.length / 8);
  cipher.set(key);
  const out = new Uint8Array(plain.length);
  for (let i = 0; i < plain.length; i += 8) {
    cipher.encrypt(plain.subarray(i, i + 8), out.subarray(i, i + 8));
  }
  return out;
}
