import { DemoCommands } from "../../../src/frame/DemoCommands.js";
import { SendPropType } from "../../../src/datatables/SendTable.js";
import { SPropFlags } from "../../../src/datatables/SPropFlags.js";
import {
  CSVCMsgCreateStringTable,
  CSVCMsgPacketEntities,
  CSVCMsgSendTable,
  CSVCMsgServerInfo,
  NETMessages,
  SVCMessages,
  CNETMsgTick,
} from "../../../src/generated/netmessages.js";
import type { CSVCMsgSendTable_sendpropT } from "../../../src/generated/netmessages.js";
import { BitWriter } from "./BitWriter.js";

export type Message = readonly [id: number, payload: Uint8Array];

export const intProp = (varName: string, numBits = 8): CSVCMsgSendTable_sendpropT => ({
  type: SendPropType.INT,
  varName,
  flags: SPropFlags.UNSIGNED,
  numBits,
});

export interface TestClass {
  readonly name: string;
  readonly table: string;
  readonly props: readonly CSVCMsgSendTable_sendpropT[];
}

/** Ids must ascend. */
export type EntityOp =
  | { readonly id: number; readonly enter: { classId: number; serial: number }; props: Values }
  | { readonly id: number; readonly update: true; props: Values }
  | { readonly id: number; readonly leave: "pvs" | "delete" };

export type Values = Readonly<Record<number, number>>;

const utf8 = new TextEncoder();

export function concat(...parts: readonly Uint8Array[]): Uint8Array {
  return new Uint8Array(Buffer.concat(parts));
}

const int32 = (value: number): Uint8Array => new Uint8Array(Int32Array.of(value).buffer);

function varint(value: number): Uint8Array {
  const out: number[] = [];
  let rest = value;
  for (; rest > 127; rest >>>= 7) out.push((rest & 127) | 128);
  return Uint8Array.of(...out, rest);
}

export function frameMessages(messages: readonly Message[]): Uint8Array {
  return concat(...messages.flatMap(([id, data]) => [varint(id), varint(data.length), data]));
}

export function demoHeader(clientName = "GOTV Demo"): Uint8Array {
  const text = (value: string): Uint8Array => {
    const field = new Uint8Array(260);
    field.set(utf8.encode(value));
    return field;
  };
  return concat(
    utf8.encode("HL2DEMO\0"),
    int32(4),
    int32(13881),
    text("test server"),
    text(clientName),
    text("de_test"),
    text("csgo"),
    new Uint8Array(16),
  );
}

export class DemoWriter {
  private readonly frames: Uint8Array[] = [];
  private readonly broadcastFrames: Uint8Array[] = [];

  constructor(private readonly classes: readonly TestClass[] = []) {}

  private frame(command: number, tick: number, body: Uint8Array, broadcastBody = body): this {
    const start = concat(Uint8Array.of(command), int32(tick), Uint8Array.of(0));
    this.frames.push(concat(start, body));
    this.broadcastFrames.push(concat(start, broadcastBody));
    return this;
  }

  packet(tick: number, ...messages: readonly Message[]): this {
    const data = frameMessages(messages);
    const sized = concat(int32(data.length), data);
    // Camera and sequence numbers come first in files only.
    return this.frame(DemoCommands.DEM_PACKET, tick, concat(new Uint8Array(160), sized), sized);
  }

  dataTables(tick = 0): this {
    const tables = this.classes.map(({ table, props }) =>
      CSVCMsgSendTable.encode({ netTableName: table, needsDecoder: true, props: [...props] }),
    );
    const end = CSVCMsgSendTable.encode({ isEnd: true, props: [] });
    const messages = [...tables, end].map(
      (table): Message => [SVCMessages.svc_SendTable, table.finish()],
    );
    const int16 = (value: number): Uint8Array => int32(value).subarray(0, 2);
    const data = concat(
      frameMessages(messages),
      int16(this.classes.length),
      ...this.classes.flatMap(({ name, table }, classId) => [
        int16(classId),
        utf8.encode(`${name}\0${table}\0`),
      ]),
    );
    return this.frame(DemoCommands.DEM_DATATABLES, tick, concat(int32(data.length), data), data);
  }

  stringTables(tick: number, data: Uint8Array): this {
    return this.frame(DemoCommands.DEM_STRINGTABLES, tick, concat(int32(data.length), data));
  }

  userCommand(tick: number, sequence: number, data: Uint8Array): this {
    return this.frame(
      DemoCommands.DEM_USERCMD,
      tick,
      concat(int32(sequence), int32(data.length), data),
    );
  }

  stop(tick: number): this {
    return this.frame(DemoCommands.DEM_STOP, tick, new Uint8Array());
  }

  entities(
    ops: readonly EntityOp[],
    options: {
      isDelta?: boolean;
      updateBaseline?: boolean;
      baseline?: number;
      deletions?: number[];
    } = {},
  ): Message {
    const { isDelta = true, deletions = [], ...rest } = options;
    const classBits = Math.ceil(Math.log2(Math.max(2, this.classes.length)));
    const classOf = new Map<number, number>(this.entityClasses);
    const writer = new BitWriter();
    let last = -1;
    for (const op of ops) {
      writer.writeUBitInt(op.id - last - 1);
      last = op.id;
      if ("leave" in op) {
        writer.writeBit(1).writeBit(op.leave === "delete" ? 1 : 0);
        continue;
      }
      if ("enter" in op) {
        writer.writeBit(0).writeBit(1);
        writer.writeBits(op.enter.classId, classBits).writeBits(op.enter.serial, 10);
        classOf.set(op.id, op.enter.classId);
      } else {
        writer.writeBit(0).writeBit(0);
      }
      writeProps(writer, this.classes[classOf.get(op.id)!]!, op.props);
    }
    if (isDelta) {
      writer.writeUBitInt(deletions.length);
      let previous = -1;
      for (const id of deletions) {
        writer.writeUBitInt(id - previous);
        previous = id;
      }
    }
    this.entityClasses = classOf;
    return [
      SVCMessages.svc_PacketEntities,
      CSVCMsgPacketEntities.encode({
        isDelta,
        updatedEntries: ops.length,
        entityData: writer.toUint8Array(),
        ...rest,
      }).finish(),
    ];
  }
  private entityClasses = new Map<number, number>();

  baseline(classId: number, props: Values): Uint8Array {
    const writer = new BitWriter();
    writeProps(writer, this.classes[classId]!, props);
    return writer.toUint8Array();
  }

  toUint8Array(clientName?: string): Uint8Array {
    return concat(demoHeader(clientName), ...this.frames);
  }

  toFragments(): Uint8Array[] {
    return [...this.broadcastFrames];
  }
}

function writeProps(writer: BitWriter, { props }: TestClass, values: Values): void {
  const entries = Object.entries(values).map(([index, value]) => [Number(index), value] as const);
  writer.writeBit(0); // The old way of writing indices: 7 bits each.
  let last = -1;
  for (const [index] of entries) {
    writer.writeBits(index - last - 1, 7);
    last = index;
  }
  writer.writeBits(0x7f, 7).writeBits(0x7f, 7); // 0xfff, the end.
  for (const [index, value] of entries) writer.writeBits(value, props[index]!.numBits!);
}

export const serverInfo = (info: Partial<CSVCMsgServerInfo> = {}): Message => [
  SVCMessages.svc_ServerInfo,
  CSVCMsgServerInfo.encode({
    isHltv: true,
    tickInterval: 1 / 64,
    maxClients: 12,
    maxClasses: 4,
    playerSlot: 0,
    ...info,
  }).finish(),
];

export const netTick = (tick: number): Message => [
  NETMessages.net_Tick,
  CNETMsgTick.encode({ tick }).finish(),
];

export function createStringTable(
  name: string,
  entries: readonly (readonly [key: string, data?: Uint8Array])[],
  maxEntries = 64,
): Message {
  const writer = new BitWriter();
  writer.writeBit(0); // No dictionary encoding.
  writeEntries(writer, entries);
  return [
    SVCMessages.svc_CreateStringTable,
    CSVCMsgCreateStringTable.encode({
      name,
      maxEntries,
      numEntries: entries.length,
      userDataFixedSize: false,
      stringData: writer.toUint8Array(),
    }).finish(),
  ];
}

export function writeEntries(
  writer: BitWriter,
  entries: readonly (readonly [key: string, data?: Uint8Array])[],
): void {
  for (const [key, data] of entries) {
    writer.writeBit(1); // The next index.
    writer.writeBit(1).writeBit(0).writeNullTerminatedString(key);
    writer.writeBit(data === undefined ? 0 : 1);
    if (data !== undefined) writer.writeBits(data.length, 14).writeBytes(data);
  }
}

export function playerInfo(info: {
  name: string;
  userId: number;
  steamId64?: bigint;
  guid?: string;
  isBot?: boolean;
  isHltv?: boolean;
}): Uint8Array {
  const bytes = new Uint8Array(340);
  const view = new DataView(bytes.buffer);
  view.setBigUint64(8, info.steamId64 ?? 0n);
  bytes.set(utf8.encode(info.name), 16);
  view.setInt32(144, info.userId);
  bytes.set(utf8.encode(info.guid ?? "BOT"), 148);
  view.setUint32(184, Number((info.steamId64 ?? 0n) & 0xffffffffn));
  bytes[316] = Number(info.isBot ?? false);
  bytes[320] = Number(info.isHltv ?? false);
  return bytes;
}

type SnapshotEntries = readonly (readonly [key: string, data?: Uint8Array])[];

export function writeSnapshot(
  tables: readonly { name: string; entries: SnapshotEntries; clientEntries?: SnapshotEntries }[],
): Uint8Array {
  const writer = new BitWriter();
  const write = (entries: SnapshotEntries): void => {
    writer.writeBits(entries.length, 16);
    for (const [key, data] of entries) {
      writer.writeNullTerminatedString(key).writeBit(data === undefined ? 0 : 1);
      if (data !== undefined) writer.writeBits(data.length, 16).writeBytes(data);
    }
  };
  writer.writeBits(tables.length, 8);
  for (const { name, entries, clientEntries } of tables) {
    writer.writeNullTerminatedString(name);
    write(entries);
    writer.writeBit(clientEntries === undefined ? 0 : 1);
    if (clientEntries !== undefined) write(clientEntries);
  }
  return writer.toUint8Array();
}
