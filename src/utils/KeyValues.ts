import { ByteReader } from "../reader/ByteReader.js";
import { decodeUtf8 } from "../reader/text.js";

export interface KeyValuesColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

/** Nested blocks are objects; a block of unnamed strings is an array. */
export type KeyValue = string | number | bigint | KeyValuesColor | string[] | KeyValues;

export interface KeyValues {
  [key: string]: KeyValue;
}

enum Type {
  Block = 0,
  String = 1,
  Int = 2,
  Float = 3,
  Pointer = 4,
  WideString = 5,
  Color = 6,
  UInt64 = 7,
  CompiledIntByte = 8,
  CompiledInt0 = 9,
  CompiledInt1 = 10,
  End = 11,
}

const MAX_DEPTH = 64;

export function parseBinaryKeyValues(data: Uint8Array): KeyValues {
  const reader = new ByteReader(data);
  const type = reader.readUInt8();
  if (type === Type.End) return {};
  const name = readString(reader, data);
  return Object.fromEntries([[name, readValue(type, reader, data, 0)]]);
}

function readBlock(reader: ByteReader, data: Uint8Array, depth: number): KeyValues | string[] {
  if (depth > MAX_DEPTH) throw new Error("KeyValues are nested too deeply");
  const entries: [string, KeyValue][] = [];
  const items: string[] = [];
  for (let type = reader.readUInt8(); type !== Type.End; type = reader.readUInt8()) {
    const name = readString(reader, data);
    const value = readValue(type, reader, data, depth + 1);
    if (name !== "") {
      entries.push([name, value]);
    } else if (typeof value === "string") {
      items.push(value);
    } else {
      throw new Error("An unnamed KeyValues entry must be a string");
    }
  }
  if (items.length === 0) return Object.fromEntries(entries);
  if (entries.length > 0) throw new Error("KeyValues block mixes named and unnamed entries");
  return items;
}

function readValue(type: number, reader: ByteReader, data: Uint8Array, depth: number): KeyValue {
  switch (type) {
    case Type.Block:
      return readBlock(reader, data, depth);
    case Type.String:
      return readString(reader, data);
    case Type.Int:
      return reader.readInt32();
    case Type.Float:
      return reader.readFloat32();
    case Type.Pointer:
      return reader.readUInt32();
    case Type.WideString: {
      // A uint16 count of UTF-16LE code units.
      const bytes = reader.readBytes((reader.readUInt8() | (reader.readUInt8() << 8)) * 2);
      return new TextDecoder("utf-16le").decode(bytes);
    }
    case Type.Color: {
      const [r, g, b, a] = reader.readBytes(4) as unknown as [number, number, number, number];
      return { r, g, b, a };
    }
    case Type.UInt64: {
      const low = BigInt(reader.readUInt32());
      return low | (BigInt(reader.readUInt32()) << 32n);
    }
    case Type.CompiledIntByte:
      return reader.readUInt8();
    case Type.CompiledInt0:
      return 0;
    case Type.CompiledInt1:
      return 1;
    default:
      throw new Error(`Invalid KeyValues type ${type}`);
  }
}

function readString(reader: ByteReader, data: Uint8Array): string {
  const start = reader.position;
  const end = data.indexOf(0, start);
  if (end < 0) throw new RangeError("Unterminated string in KeyValues");
  reader.position = end + 1;
  return decodeUtf8(data, start, end);
}
