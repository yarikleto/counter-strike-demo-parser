/**
 * SnapshotParser — decodes the `dem_stringtables` snapshot frame.
 *
 * `dem_stringtables` is a full snapshot of every string table at the moment
 * the frame was recorded. Demos recorded by a player begin with one: they
 * start in the middle of a match, and it is where the players who joined
 * earlier and most instance baselines come from.
 *
 * It is distinct from the incremental `CSVCMsg_CreateStringTable` /
 * `CSVCMsg_UpdateStringTable` messages, which compress keys. Like those it is
 * a BIT stream: flags take a single bit, so nothing after the first one is
 * byte-aligned.
 *
 * Wire format (`CNetworkStringTableContainer::ReadStringTables`):
 * ```
 *   u8   numTables
 *   for each table:
 *     string  tableName
 *     entries
 *     bit     hasClientEntries
 *     if hasClientEntries: entries
 *
 *   entries:
 *     u16     count
 *     for each entry:
 *       string  key
 *       bit     hasData
 *       if hasData: u16 dataLength, bytes data[dataLength]
 * ```
 */
import { BitReader } from "../reader/BitReader.js";

/**
 * Decoded representation of a `dem_stringtables` snapshot frame.
 *
 * Each `tables[i]` mirrors the wire structure: a name + a list of entries
 * (each `key` + raw `data: Uint8Array` blob) + the entries that the recording
 * client added on its own, which are not part of the table.
 */
export interface DecodedStringTableSnapshot {
  readonly tables: readonly DecodedSnapshotTable[];
}

/** A single decoded table inside a snapshot. */
export interface DecodedSnapshotTable {
  readonly name: string;
  readonly entries: readonly DecodedSnapshotEntry[];
  readonly clientEntries: readonly DecodedSnapshotEntry[];
}

export interface DecodedSnapshotEntry {
  readonly key: string;
  readonly data: Uint8Array;
}

const MAX_STRING_LENGTH = 4096;

/**
 * Decode the body of a `dem_stringtables` frame into a list of decoded tables.
 *
 * The input `buffer` is the raw length-prefixed payload that the frame parser
 * extracted from the demo file (without the leading int32 length, which has
 * already been consumed). Throws `RangeError` if the buffer is truncated mid-
 * structure, matching the failure mode of the rest of the parser stack.
 */
export function parseStringTableSnapshot(buffer: Uint8Array): DecodedStringTableSnapshot {
  const reader = new BitReader(buffer);
  const numTables = reader.readBits(8);
  const tables: DecodedSnapshotTable[] = [];
  for (let i = 0; i < numTables; i++) {
    tables.push(readTable(reader));
  }
  return { tables };
}

function readTable(reader: BitReader): DecodedSnapshotTable {
  const name = reader.readString(MAX_STRING_LENGTH);
  const entries = readEntries(reader);
  const clientEntries = reader.readBit() === 1 ? readEntries(reader) : [];
  return { name, entries, clientEntries };
}

function readEntries(reader: BitReader): DecodedSnapshotEntry[] {
  const count = reader.readBits(16);
  const entries: DecodedSnapshotEntry[] = [];
  for (let i = 0; i < count; i++) {
    const key = reader.readString(MAX_STRING_LENGTH);
    const length = reader.readBit() === 1 ? reader.readBits(16) : 0;
    // A copy: a view would keep the whole demo in memory.
    entries.push({ key, data: Uint8Array.from(reader.readBytes(length)) });
  }
  return entries;
}
