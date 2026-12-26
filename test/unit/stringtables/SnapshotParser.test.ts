/**
 * Unit tests for `parseStringTableSnapshot`, the decoder of `dem_stringtables`
 * frames. Flags are single bits, so everything after the first is unaligned.
 */
import { describe, expect, it } from "vitest";
import { parseStringTableSnapshot } from "../../../src/stringtables/SnapshotParser.js";
import { writeSnapshot } from "../_helpers/DemoWriter.js";

describe("parseStringTableSnapshot", () => {
  it("returns no tables for an empty snapshot", () => {
    expect(parseStringTableSnapshot(Uint8Array.of(0)).tables).toEqual([]);
  });

  it("decodes entries with and without data", () => {
    const data = writeSnapshot([
      {
        name: "downloadables",
        entries: [["alpha", Uint8Array.of(0xde, 0xad)], ["beta"], ["gamma"]],
      },
    ]);
    expect(parseStringTableSnapshot(data).tables).toEqual([
      {
        name: "downloadables",
        entries: [
          { key: "alpha", data: Uint8Array.of(0xde, 0xad) },
          { key: "beta", data: new Uint8Array() },
          { key: "gamma", data: new Uint8Array() },
        ],
        clientEntries: [],
      },
    ]);
  });

  it("decodes several tables, some with client entries", () => {
    const data = writeSnapshot([
      { name: "modelprecache", entries: [["models/foo.mdl"]] },
      {
        name: "userinfo",
        entries: [["0", Uint8Array.of(1)]],
        clientEntries: [["x"], ["y", Uint8Array.of(2)]],
      },
      { name: "lightstyles", entries: [] },
    ]);
    const { tables } = parseStringTableSnapshot(data);
    expect(tables.map((t) => t.name)).toEqual(["modelprecache", "userinfo", "lightstyles"]);
    expect(tables[1]!.entries).toEqual([{ key: "0", data: Uint8Array.of(1) }]);
    expect(tables[1]!.clientEntries).toEqual([
      { key: "x", data: new Uint8Array() },
      { key: "y", data: Uint8Array.of(2) },
    ]);
  });

  it("copies the data, so that keeping it does not keep the demo", () => {
    const data = writeSnapshot([{ name: "t", entries: [["k", Uint8Array.of(0x11, 0x22)]] }]);
    const blob = parseStringTableSnapshot(data).tables[0]!.entries[0]!.data;
    data.fill(0);
    expect(blob).toEqual(Uint8Array.of(0x11, 0x22));
  });

  it("throws on a truncated snapshot", () => {
    const data = writeSnapshot([{ name: "t", entries: [["key", Uint8Array.of(1, 2, 3)]] }]);
    expect(() => parseStringTableSnapshot(data.subarray(0, 8))).toThrow(RangeError);
  });
});
