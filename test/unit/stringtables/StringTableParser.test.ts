/**
 * Unit tests for the string-table entry parser.
 *
 * Bit-stream wire format is documented in `StringTableParser.ts`. These
 * tests build small payloads by hand using a `BitWriter` helper that
 * mirrors `BitReader`'s LSB-first-within-byte layout, then assert the
 * decoded entries and bit cursor.
 */
import { describe, it, expect } from "vitest";
import { BitWriter } from "../_helpers/BitWriter.js";
import { BitReader } from "../../../src/reader/BitReader.js";
import { StringTable } from "../../../src/stringtables/StringTable.js";
import {
  bitsForMaxEntries,
  parseStringTableEntries,
} from "../../../src/stringtables/StringTableParser.js";

function makeTable(
  opts: Partial<{
    name: string;
    maxEntries: number;
    userDataFixedSize: boolean;
    userDataSize: number;
    userDataSizeBits: number;
    flags: number;
  }> = {},
): StringTable {
  return new StringTable({
    name: opts.name ?? "test",
    maxEntries: opts.maxEntries ?? 64,
    userDataFixedSize: opts.userDataFixedSize ?? false,
    userDataSize: opts.userDataSize ?? 0,
    userDataSizeBits: opts.userDataSizeBits ?? 0,
    flags: opts.flags ?? 0,
  });
}

describe("bitsForMaxEntries", () => {
  it("returns ceil(log2(N)) for power-of-two table sizes", () => {
    expect(bitsForMaxEntries(64)).toBe(6);
    expect(bitsForMaxEntries(2048)).toBe(11);
    expect(bitsForMaxEntries(1024)).toBe(10);
  });

  it("returns 0 for trivial table sizes", () => {
    expect(bitsForMaxEntries(1)).toBe(0);
    expect(bitsForMaxEntries(0)).toBe(0);
  });
});

describe("parseStringTableEntries — empty", () => {
  it("returns no changes when numEntries is 0", () => {
    const writer = new BitWriter();
    // No bits written.
    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable();
    const result = parseStringTableEntries(reader, table, 0);
    expect(result.changedEntries).toEqual([]);
    expect(table.size).toBe(0);
  });
});

describe("parseStringTableEntries — single direct-mode entry", () => {
  it("reads index, string, and no-userdata flag", () => {
    const writer = new BitWriter();
    // Index encoding: 0 -> read entryBits as absolute index. maxEntries=64 -> 6 bits.
    writer.writeBit(0);
    writer.writeBits(5, 6); // index = 5
    // Has-string: 1
    writer.writeBit(1);
    // No history: 0 -> direct mode
    writer.writeBit(0);
    writer.writeNullTerminatedString("hello");
    // No userdata
    writer.writeBit(0);

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({ maxEntries: 64 });
    const result = parseStringTableEntries(reader, table, 1);

    expect(result.changedEntries).toHaveLength(1);
    expect(table.getByIndex(5)?.key).toBe("hello");
    expect(table.getByIndex(5)?.userData).toBeUndefined();
    expect(table.getByName("hello")).toBeDefined();
  });

  it("uses sequential index when index-bit is 1 (previous + 1)", () => {
    const writer = new BitWriter();
    // First entry: absolute index 3
    writer.writeBit(0);
    writer.writeBits(3, 6);
    writer.writeBit(1); // has-string
    writer.writeBit(0); // direct
    writer.writeNullTerminatedString("a");
    writer.writeBit(0); // no userdata
    // Second entry: sequential -> previous+1 = 4
    writer.writeBit(1); // sequential
    writer.writeBit(1); // has-string
    writer.writeBit(0); // direct
    writer.writeNullTerminatedString("b");
    writer.writeBit(0); // no userdata

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({ maxEntries: 64 });
    parseStringTableEntries(reader, table, 2);
    expect(table.getByIndex(3)?.key).toBe("a");
    expect(table.getByIndex(4)?.key).toBe("b");
  });
});

describe("parseStringTableEntries — history-prefix mode", () => {
  it("composes prefix from prior history entry plus suffix", () => {
    const writer = new BitWriter();
    // Entry 0: absolute index 0, direct "model_player_terror"
    writer.writeBit(0); // absolute index
    writer.writeBits(0, 6);
    writer.writeBit(1); // has-string
    writer.writeBit(0); // direct
    writer.writeNullTerminatedString("model_player_terror");
    writer.writeBit(0); // no userdata

    // Entry 1: sequential index, history-prefix mode, copy 13 bytes
    // ("model_player_") from history slot 0, then append suffix "ct".
    writer.writeBit(1); // sequential
    writer.writeBit(1); // has-string
    writer.writeBit(1); // history mode
    writer.writeBits(0, 5); // historyIndex = 0
    writer.writeBits(13, 5); // bytesToCopy = 13
    writer.writeNullTerminatedString("ct");
    writer.writeBit(0); // no userdata

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({ maxEntries: 64 });
    parseStringTableEntries(reader, table, 2);
    expect(table.getByIndex(0)?.key).toBe("model_player_terror");
    expect(table.getByIndex(1)?.key).toBe("model_player_ct");
  });

  it("keeps 32 history entries so index 31 addresses the oldest one", () => {
    // Regression: the ring used to be capped at 31, which shifted every
    // reference by one once the ring filled up and garbled modelprecache
    // paths (e.g. "ied_dropped.mdlpist_fraggrenade_dropped.mdl").
    const writer = new BitWriter();
    for (let i = 0; i < 33; i++) {
      writer.writeBit(i === 0 ? 0 : 1); // absolute index 0, then sequential
      if (i === 0) writer.writeBits(0, 7);
      writer.writeBit(1); // has-string
      writer.writeBit(0); // direct
      writer.writeNullTerminatedString(`models/entry_${i}.mdl`);
      writer.writeBit(0); // no userdata
    }
    // Entry 33: copy "models/entry_" (13 bytes) from history slot 31 — after
    // 33 pushes into a 32-entry ring that is entry 32.
    writer.writeBit(1);
    writer.writeBit(1); // has-string
    writer.writeBit(1); // history mode
    writer.writeBits(31, 5);
    writer.writeBits(16, 5); // "models/entry_32."
    writer.writeNullTerminatedString("vmt");
    writer.writeBit(0);
    // Entry 34: slot 0 is the oldest surviving entry — entry 2.
    writer.writeBit(1);
    writer.writeBit(1);
    writer.writeBit(1);
    writer.writeBits(0, 5);
    writer.writeBits(15, 5); // "models/entry_2."
    writer.writeNullTerminatedString("vmt");
    writer.writeBit(0);

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({ maxEntries: 128 });
    parseStringTableEntries(reader, table, 35);
    expect(table.getByIndex(33)?.key).toBe("models/entry_32.vmt");
    expect(table.getByIndex(34)?.key).toBe("models/entry_2.vmt");
  });
});

describe("parseStringTableEntries — fixed-size user data", () => {
  it("reads exactly userDataSizeBits bits into the entry", () => {
    const writer = new BitWriter();
    writer.writeBit(1); // sequential index (-1+1=0)
    writer.writeBit(1); // has-string
    writer.writeBit(0); // direct
    writer.writeNullTerminatedString("k");
    writer.writeBit(1); // has-userdata
    // Fixed size: 16 bits = 2 bytes.
    writer.writeBits(0xab, 8);
    writer.writeBits(0xcd, 8);

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({
      maxEntries: 64,
      userDataFixedSize: true,
      userDataSize: 2,
      userDataSizeBits: 16,
    });
    parseStringTableEntries(reader, table, 1);
    const entry = table.getByIndex(0);
    expect(entry?.userData).toEqual(new Uint8Array([0xab, 0xcd]));
  });
});

describe("parseStringTableEntries — variable-size user data", () => {
  it("reads 14-bit length then that many bytes", () => {
    const writer = new BitWriter();
    writer.writeBit(1); // sequential index = 0
    writer.writeBit(1); // has-string
    writer.writeBit(0); // direct
    writer.writeNullTerminatedString("k");
    writer.writeBit(1); // has-userdata
    writer.writeBits(3, 14); // 3 bytes
    writer.writeBytes(new Uint8Array([1, 2, 3]));

    const reader = new BitReader(writer.toUint8Array());
    const table = makeTable({ maxEntries: 64 });
    parseStringTableEntries(reader, table, 1);
    expect(table.getByIndex(0)?.userData).toEqual(new Uint8Array([1, 2, 3]));
  });
});

describe("parseStringTableEntries — string carry-over on update", () => {
  it("preserves the prior key when the has-string bit is 0", () => {
    const writer1 = new BitWriter();
    writer1.writeBit(0); // absolute index
    writer1.writeBits(0, 6);
    writer1.writeBit(1); // has-string
    writer1.writeBit(0); // direct
    writer1.writeNullTerminatedString("original");
    writer1.writeBit(0); // no userdata
    const reader1 = new BitReader(writer1.toUint8Array());
    const table = makeTable({ maxEntries: 64 });
    parseStringTableEntries(reader1, table, 1);

    // Update: hit the same index without sending a string, but with new
    // userdata.
    const writer2 = new BitWriter();
    writer2.writeBit(0); // absolute index
    writer2.writeBits(0, 6);
    writer2.writeBit(0); // no string this time
    writer2.writeBit(1); // has-userdata
    writer2.writeBits(2, 14);
    writer2.writeBytes(new Uint8Array([0xaa, 0xbb]));
    const reader2 = new BitReader(writer2.toUint8Array());
    parseStringTableEntries(reader2, table, 1);

    const entry = table.getByIndex(0);
    expect(entry?.key).toBe("original");
    expect(entry?.userData).toEqual(new Uint8Array([0xaa, 0xbb]));
  });

  it("starts every message with an empty history", () => {
    const first = new BitWriter();
    first.writeBit(1); // next index
    first.writeBit(1); // has-string
    first.writeBit(0); // direct
    first.writeNullTerminatedString("model_player_terror");
    first.writeBit(0); // no userdata
    const table = makeTable({ maxEntries: 64 });
    parseStringTableEntries(new BitReader(first.toUint8Array()), table, 1);

    const second = new BitWriter();
    for (const [historyIndex, copied, suffix] of [
      [0, 0, "models/a.mdl"],
      [0, 7, "b.mdl"],
    ] as const) {
      second.writeBit(1); // next index
      second.writeBit(1); // has-string
      second.writeBit(1); // history mode
      second.writeBits(historyIndex, 5);
      second.writeBits(copied, 5);
      second.writeNullTerminatedString(suffix);
      second.writeBit(0); // no userdata
    }
    parseStringTableEntries(new BitReader(second.toUint8Array()), table, 2);
    // The copy is of this message's first string, not of the earlier one's.
    expect(table.getByIndex(1)?.key).toBe("models/b.mdl");
  });

  it("keeps the user data of an entry that comes without any", () => {
    const table = makeTable({ maxEntries: 64 });
    table.setEntry(3, "a", Uint8Array.of(1, 2));
    const writer = new BitWriter();
    for (const bytes of [undefined, Uint8Array.of(9)]) {
      writer.writeBit(0); // absolute index
      writer.writeBits(3, 6);
      writer.writeBit(0); // no string
      writer.writeBit(bytes === undefined ? 0 : 1);
      if (bytes !== undefined) {
        writer.writeBits(bytes.length, 14);
        writer.writeBytes(bytes);
      }
    }
    const { changes } = parseStringTableEntries(new BitReader(writer.toUint8Array()), table, 2);
    expect(changes).toEqual([
      { index: 3, key: "a", userData: Uint8Array.of(1, 2), oldUserData: Uint8Array.of(1, 2) },
      { index: 3, key: "a", userData: Uint8Array.of(9), oldUserData: Uint8Array.of(1, 2) },
    ]);
  });
});
